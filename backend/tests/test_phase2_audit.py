"""Phase 2 Audit Tests: Numerical Rate-Card Verification, Edge Cases, Validation & DB Disconnection."""

import uuid
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.engines.elasticity.simulator import run_elasticity_simulation
from app.main import create_app


def test_zero_traffic_edge_case_across_all_five_models(client: TestClient) -> None:
    resp = client.post(
        "/api/estimate",
        json={
            "users": 10,
            "hourly_traffic_rps": [0.0] * 24,
            "storage_gb": 0.0,
            "data_out_gb": 0.0,
            "requires_os_control": False,
            "requires_campus_data": False,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    by_key = {m["model_key"]: m for m in body["cost_comparison"]}

    # Minimum 1 instance × 720 hours
    assert by_key["on_demand_iaas"]["total_monthly_cost_inr"] == 2880.00  # 720 * ₹4
    assert by_key["reserved_iaas"]["total_monthly_cost_inr"] == 1728.00  # 720 * ₹2.40
    assert by_key["paas"]["total_monthly_cost_inr"] == 4320.00  # 720 * ₹6
    assert by_key["saas"]["total_monthly_cost_inr"] == 1500.00  # 10 * ₹150
    assert by_key["on_premise"]["amortized_capex_inr"] == 6666.67  # 240,000 / 36
    assert by_key["on_premise"]["upkeep_cost_inr"] == 3000.00
    assert by_key["on_premise"]["total_monthly_cost_inr"] == 9666.67

    sim = run_elasticity_simulation([0.0] * 24, compute_option="iaas_small")
    assert sim.monthly_compute_cost_inr == 2880.00
    assert sim.elastic_overprovisioning_waste_inr == 2880.00
    assert sim.average_utilization_pct == 0.0
    assert sim.sla_breach_hours == 0


def test_exact_70_percent_threshold_boundaries(client: TestClient) -> None:
    # Exactly 70.0 RPS fits 1 IaaS Small (100 * 0.70 = 70), 1 PaaS (150 * 0.70 = 105), 1 On-Prem (400 * 0.70 = 280)
    r1 = client.post(
        "/api/estimate",
        json={
            "users": 100,
            "hourly_traffic_rps": [70.0] * 24,
            "storage_gb": 0.0,
            "data_out_gb": 0.0,
        },
    ).json()
    by_k1 = {m["model_key"]: m for m in r1["cost_comparison"]}
    assert by_k1["on_demand_iaas"]["total_monthly_cost_inr"] == 2880.00
    assert by_k1["paas"]["total_monthly_cost_inr"] == 4320.00

    # 70.01 RPS crosses 70% threshold on IaaS Small -> 2 Small instances (₹5,760) or 1 Medium (₹5,760), while 1 PaaS still holds up to 105 RPS
    r2 = client.post(
        "/api/estimate",
        json={
            "users": 100,
            "hourly_traffic_rps": [70.01] * 24,
            "storage_gb": 0.0,
            "data_out_gb": 0.0,
        },
    ).json()
    by_k2 = {m["model_key"]: m for m in r2["cost_comparison"]}
    assert by_k2["on_demand_iaas"]["total_monthly_cost_inr"] == 5760.00
    assert by_k2["paas"]["total_monthly_cost_inr"] == 4320.00

    # 280.5 RPS exceeds single On-Premise node 70% target (280 RPS) -> scales to 2 nodes (₹19,333.33/mo)
    r3 = client.post(
        "/api/estimate",
        json={
            "users": 500,
            "hourly_traffic_rps": [280.5] * 24,
            "storage_gb": 0.0,
            "data_out_gb": 0.0,
        },
    ).json()
    onprem3 = {m["model_key"]: m for m in r3["cost_comparison"]}["on_premise"]
    assert onprem3["provisioned_peak_instances"] == 2
    assert onprem3["initial_capex_inr"] == 480000.00
    assert onprem3["amortized_capex_inr"] == 13333.33
    assert onprem3["upkeep_cost_inr"] == 6000.00
    assert onprem3["total_monthly_cost_inr"] == 19333.33


def test_fractional_rounding_reconciliation_and_breakeven_math(client: TestClient) -> None:
    # Steady 280 RPS requires 4 IaaS Small = 4 * 720 * ₹4 = ₹11,520/mo compute
    # On-Premise = ₹2,40,000 upfront + ₹3,000/mo upkeep (storage & transfer cancel out identically!)
    # Exact crossover vs On-Demand IaaS: 240,000 / (11,520 - 3,000) = 240,000 / 8,520 = 28.169014... -> 28.17 months
    resp = client.post(
        "/api/estimate",
        json={
            "users": 250,
            "hourly_traffic_rps": [280.0] * 24,
            "storage_gb": 123.456,  # -> 123.46 GB * ₹2 = ₹246.92
            "data_out_gb": 78.914,  # -> 78.91 GB * ₹5 = ₹394.55
            "requires_os_control": False,
            "requires_campus_data": False,
        },
    )
    assert resp.status_code == 200
    body = resp.json()

    for model in body["cost_comparison"]:
        reconstructed = round(
            model["compute_cost_inr"] + model["storage_cost_inr"] + model["data_transfer_cost_inr"],
            2,
        )
        assert reconstructed == model["total_monthly_cost_inr"], model
        if model["model_key"] == "on_premise":
            assert (
                round(model["amortized_capex_inr"] + model["upkeep_cost_inr"], 2)
                == model["compute_cost_inr"]
            )

    assert body["breakeven"]["breakeven_month_vs_on_demand_iaas"] == 28.17


def test_fixed_vs_elastic_and_waste_reporting_in_elasticity_lab(client: TestClient) -> None:
    curve = [35.0] * 20 + [280.0] * 4  # 20 quiet hours (1 Small inst) + 4 peak hours (4 Small insts)
    resp = client.post(
        "/api/elasticity/simulate",
        json={
            "hourly_traffic_rps": curve,
            "compute_option": "iaas_small",
            "target_utilization": 0.70,
            "minimum_instances": 1,
            "scale_up_delay_hours": 1,
        },
    )
    assert resp.status_code == 200
    sim = resp.json()
    assert sim["fixed_peak_instances"] == 4
    assert sim["fixed_monthly_instance_hours_720h"] == 2880  # 4 * 720
    assert sim["fixed_monthly_compute_cost_inr"] == 11520.00  # 2880 * ₹4
    assert sim["fixed_reserved_monthly_compute_cost_inr"] == 6912.00  # 40% off
    assert sim["monthly_compute_cost_inr"] < sim["fixed_monthly_compute_cost_inr"]
    assert sim["elastic_vs_fixed_savings_inr"] > 0
    assert sim["fixed_overprovisioning_waste_inr"] > sim["elastic_overprovisioning_waste_inr"]


def test_malformed_inputs_negative_rps_invalid_uuids_and_duplicates(client: TestClient) -> None:
    # Negative RPS in Elasticity Lab -> 422
    r_neg = client.post(
        "/api/elasticity/simulate",
        json={"hourly_traffic_rps": [-10.0] + [20.0] * 23, "compute_option": "paas"},
    )
    assert r_neg.status_code == 422

    # used_storage_gb > provisioned_storage_gb in CloudOpt -> 422
    r_stor = client.post(
        "/api/cloudopt/analyze",
        json={
            "hourly_traffic_rps": [50.0] * 24,
            "provisioned_storage_gb": 100.0,
            "used_storage_gb": 250.0,
        },
    )
    assert r_stor.status_code == 422

    # Malformed JSON -> 422
    r_json = client.post(
        "/api/estimate",
        content="{broken_json",
        headers={"Content-Type": "application/json"},
    )
    assert r_json.status_code == 422

    # Invalid UUID format -> 422
    r_uuid = client.get("/api/scenarios/not-a-valid-uuid")
    assert r_uuid.status_code == 422

    # Duplicate scenario IDs in comparison set -> 422
    dup_id = str(uuid.uuid4())
    r_dup = client.post(
        "/api/scenarios/comparisons",
        json={"title": "Dup Test", "scenario_ids": [dup_id, dup_id]},
    )
    assert r_dup.status_code == 422


def test_database_disconnection_never_falls_back_to_sqlite_or_memory() -> None:
    disconnected_cfg = Settings(
        _env_file=None,  # type: ignore[call-arg]
        app_env="test",
        database_url="postgresql+psycopg://nobody:wrong@127.0.0.1:59997/nonexistent_db",
        db_connect_timeout_seconds=1,
    )
    disc_client = TestClient(create_app(settings_override=disconnected_cfg))

    health = disc_client.get("/health")
    assert health.status_code == 200
    h_json = health.json()
    assert h_json["database"]["configured"] is True
    assert h_json["database"]["connected"] is False
    assert h_json["database"]["dialect"] == "postgresql"

    sc_resp = disc_client.get("/api/scenarios")
    assert sc_resp.status_code == 503
    assert sc_resp.json()["error"]["code"] == "DATABASE_UNAVAILABLE"
