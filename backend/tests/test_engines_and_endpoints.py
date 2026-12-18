"""Unit and API tests for all six deterministic domain engines and POST /api/estimate."""

from fastapi.testclient import TestClient

from app.engines.elasticity.simulator import run_elasticity_simulation


def test_elasticity_simulator_enforces_70_pct_target_and_1h_scale_up_delay() -> None:
    # Flat 50 RPS except sharp jump to 180 RPS at hour 8, sustained at hour 9, back to 50 at hour 10
    curve = [50.0] * 24
    curve[8] = 180.0
    curve[9] = 180.0

    sim = run_elasticity_simulation(
        hourly_traffic_rps=curve,
        compute_option="iaas_small",  # 100 RPS raw, 70 RPS @ 70% target, ₹4/hr
        target_utilization=0.70,
        minimum_instances=1,
        scale_up_delay_hours=1,
    )
    # At hour 7: demand=50 <= 70 -> 1 active instance
    assert sim.hourly_points[7].active_instances == 1
    # At hour 8: desired=ceil(180/70)=3, but 1h scale-up delay keeps active=1 with 2 pending!
    assert sim.hourly_points[8].desired_instances == 3
    assert sim.hourly_points[8].active_instances == 1
    assert sim.hourly_points[8].pending_scale_up_instances == 2
    assert sim.hourly_points[8].sla_breach is True
    assert sim.hourly_points[8].unserved_rps == 80.0
    # At hour 9: pending instances arrive -> active=3, utilization=180/300=60%
    assert sim.hourly_points[9].active_instances == 3
    assert sim.hourly_points[9].sla_breach is False
    assert sim.hourly_points[9].utilization_pct == 60.0
    # At hour 10: demand drops to 50 -> immediate hourly scale-down to 1 instance
    assert sim.hourly_points[10].active_instances == 1


def test_post_estimate_exact_pricing_and_constraints(
    client: TestClient,
    sample_diurnal_curve: list[float],
) -> None:
    payload = {
        "users": 400,
        "hourly_traffic_rps": sample_diurnal_curve,
        "storage_gb": 250.0,
        "data_out_gb": 100.0,
        "requires_os_control": True,
        "requires_campus_data": False,
    }
    resp = client.post("/api/estimate", json=payload)
    assert resp.status_code == 200
    body = resp.json()

    # Verify all 5 cost models returned
    keys = {m["model_key"] for m in body["cost_comparison"]}
    assert keys == {"on_demand_iaas", "reserved_iaas", "paas", "saas", "on_premise"}

    by_key = {m["model_key"]: m for m in body["cost_comparison"]}
    # Storage = 250 * ₹2 = ₹500; Egress = 100 * ₹5 = ₹500
    assert by_key["on_demand_iaas"]["storage_cost_inr"] == 500.0
    assert by_key["on_demand_iaas"]["data_transfer_cost_inr"] == 500.0
    # SaaS = 400 * ₹150 = ₹60,000
    assert by_key["saas"]["total_monthly_cost_inr"] == 60000.0

    # OS control = True must disqualify SaaS and PaaS
    disq_names = {d["option"] for d in body["recommendation"]["disqualified_options"]}
    assert "Turnkey SaaS" in disq_names
    assert "Managed PaaS" in disq_names
    assert body["recommendation"]["recommended_service_key"] not in ("paas", "saas")


def test_campus_data_residency_disqualifies_pure_public_cloud(
    client: TestClient,
    sample_diurnal_curve: list[float],
) -> None:
    resp = client.post(
        "/api/estimate",
        json={
            "users": 150,
            "hourly_traffic_rps": [80.0] * 24,
            "storage_gb": 500.0,
            "data_out_gb": 40.0,
            "requires_os_control": False,
            "requires_campus_data": True,
        },
    )
    assert resp.status_code == 200
    rec = resp.json()["recommendation"]
    assert rec["recommended_deployment_model"] in ("Private / On-Premise", "Hybrid Cloud")
    disq = {d["option"] for d in rec["disqualified_options"]}
    assert "Public Cloud" in disq


def test_cloudopt_identifies_savings_and_hybrid_plan(
    client: TestClient,
    sample_diurnal_curve: list[float],
) -> None:
    resp = client.post(
        "/api/cloudopt/analyze",
        json={
            "current_model": "on_demand_iaas",
            "current_tier": "iaas_large",
            "provisioned_static_instances": 4,
            "users": 300,
            "hourly_traffic_rps": sample_diurnal_curve,
            "provisioned_storage_gb": 1000.0,
            "used_storage_gb": 300.0,
            "data_out_gb": 120.0,
            "requires_os_control": False,
            "requires_campus_data": False,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["current_monthly_cost_inr"] > data["optimized_monthly_cost_inr"]
    assert data["monthly_savings_inr"] > 0
    assert len(data["findings"]) >= 2


def test_repolens_static_manifest_inspection_and_ssrf_guard(client: TestClient) -> None:
    # Reject non-GitHub URLs (SSRF prevention)
    bad = client.post(
        "/api/repolens/analyze",
        json={"github_url": "http://169.254.169.254/latest/meta-data/"},
    )
    assert bad.status_code == 400
    assert bad.json()["error"]["code"] == "UNTRUSTED_REPOSITORY_INPUT"

    # Static manifest inspection succeeds offline without code execution
    good = client.post(
        "/api/repolens/analyze",
        json={
            "manifest_files": [
                {
                    "path": "frontend/package.json",
                    "content": '{"dependencies": {"next": "15.2.1", "react": "19.0.0"}}',
                },
                {
                    "path": "backend/requirements.txt",
                    "content": "fastapi==0.115.11\nsqlalchemy==2.0.38\npsycopg[binary]==3.2.6\n",
                },
            ],
            "expected_users": 300,
            "expected_peak_rps": 160.0,
            "requires_campus_data": False,
        },
    )
    assert good.status_code == 200
    res = good.json()
    detected_names = {c["name"] for c in res["detected_components"]}
    assert "Next.js" in detected_names
    assert "FastAPI" in detected_names
    assert "PostgreSQL / SQLAlchemy" in detected_names
    assert res["synthesized_estimate"]["recommendation"]["estimated_monthly_cost_inr"] > 0


def test_validation_rejects_invalid_traffic_curve_length(client: TestClient) -> None:
    resp = client.post(
        "/api/estimate",
        json={
            "users": 100,
            "hourly_traffic_rps": [10.0, 20.0, 30.0],
            "storage_gb": 50.0,
            "data_out_gb": 10.0,
        },
    )
    assert resp.status_code == 422
    assert resp.json()["error"]["code"] == "REQUEST_VALIDATION_ERROR"
