"""Phase 4 Final Release Gate Tests: Official PS-02 Invariants, Anti-Spoofing Rate Limits & Log Hygiene."""

from decimal import Decimal
import logging
from fastapi.testclient import TestClient
import pytest
from sqlalchemy import text

from app.core.config import Settings
from app.core.database import get_engine
from app.core.pricing_config import OFFICIAL_CATALOG
from app.engines.elasticity.simulator import run_elasticity_simulation
from app.main import app, create_app
from app.schemas.estimation import ElasticitySimulationRequest


def test_official_ps2_parameters_and_rate_card_unchanged() -> None:
    p = OFFICIAL_CATALOG.parameters
    rc = OFFICIAL_CATALOG.rate_card

    # Official operational parameters
    assert p.target_utilization == Decimal("0.70")
    assert p.minimum_instances == 1
    assert p.scale_up_delay_hours == 1
    assert p.monthly_hours == 720
    assert p.simulation_hours == 24

    # Request schema defaults match official parameters
    req_default = ElasticitySimulationRequest(hourly_traffic_rps=[50.0] * 24)
    assert req_default.target_utilization == 0.70
    assert req_default.minimum_instances == 1
    assert req_default.scale_up_delay_hours == 1

    # Official ABES Cloud fictional rate card
    assert rc.iaas_small.hourly_rate_inr == Decimal("4.00")
    assert rc.iaas_small.capacity_rps == 100
    assert rc.iaas_medium.hourly_rate_inr == Decimal("8.00")
    assert rc.iaas_medium.capacity_rps == 200
    assert rc.iaas_large.hourly_rate_inr == Decimal("16.00")
    assert rc.iaas_large.capacity_rps == 400
    assert rc.reserved_iaas.discount_fraction == Decimal("0.40")
    assert rc.reserved_iaas.committed_hours_per_month == 720
    assert rc.paas.hourly_rate_inr == Decimal("6.00")
    assert rc.paas.capacity_rps_per_instance == 150
    assert rc.saas.monthly_rate_per_user_inr == Decimal("150.00")
    assert rc.saas.unlimited_capacity is True
    assert rc.on_premise.initial_hardware_cost_inr == Decimal("240000.00")
    assert rc.on_premise.amortization_months == 36
    assert rc.on_premise.monthly_upkeep_inr == Decimal("3000.00")
    assert rc.on_premise.capacity_rps_per_node == 400
    assert rc.storage_per_gb_month_inr == Decimal("2.00")
    assert rc.data_transfer_out_per_gb_inr == Decimal("5.00")


def test_default_one_hour_delay_serves_new_instances_only_from_next_hour() -> None:
    curve = [50.0] * 24
    curve[6] = 250.0
    curve[7] = 250.0

    # Omit scale_up_delay_hours to test official default (1 hour)
    sim = run_elasticity_simulation(curve, compute_option="iaas_small")
    assert sim.scale_up_delay_hours == 1
    assert sim.target_utilization_pct == 70.0
    assert sim.minimum_instances == 1

    # Hour 5: 50 RPS -> 1 active instance
    assert sim.hourly_points[5].active_instances == 1
    # Hour 6: demand jumps to 250 RPS -> desired = ceil(250/70) = 4, but active stays 1 during hour 6!
    assert sim.hourly_points[6].desired_instances == 4
    assert sim.hourly_points[6].active_instances == 1
    assert sim.hourly_points[6].pending_scale_up_instances == 3
    # Hour 7: the 3 new instances arrive and serve traffic starting at hour 7 (active == 4)
    assert sim.hourly_points[7].active_instances == 4
    assert sim.hourly_points[7].pending_scale_up_instances == 0


def test_rate_limiter_resists_x_forwarded_for_header_spoofing() -> None:
    # Default trust_proxy_headers=False: rotating X-Forwarded-For / X-Real-IP headers MUST NOT bypass limit
    cfg = Settings(
        _env_file=None,  # type: ignore[call-arg]
        app_env="test",
        database_url=None,
        rate_limit_enabled=True,
        rate_limit_compute_per_minute=2,
        trust_proxy_headers=False,
    )
    test_client = TestClient(create_app(settings_override=cfg))
    body = {"users": 50, "hourly_traffic_rps": [30.0] * 24, "storage_gb": 10.0, "data_out_gb": 5.0}

    r1 = test_client.post(
        "/api/estimate",
        json=body,
        headers={"X-Forwarded-For": "198.51.100.10", "X-Real-IP": "198.51.100.10"},
    )
    r2 = test_client.post(
        "/api/estimate",
        json=body,
        headers={"X-Forwarded-For": "198.51.100.20", "X-Real-IP": "198.51.100.20"},
    )
    r3_spoof = test_client.post(
        "/api/estimate",
        json=body,
        headers={"X-Forwarded-For": "198.51.100.30", "X-Real-IP": "198.51.100.30"},
    )
    assert r1.status_code == 200
    assert r2.status_code == 200
    assert r3_spoof.status_code == 429
    assert r3_spoof.json()["error"]["code"] == "RATE_LIMIT_EXCEEDED"

    # Even when trust_proxy_headers=True behind a 1-hop proxy, attacker-prepended leftmost IPs cannot bypass
    proxy_cfg = Settings(
        _env_file=None,  # type: ignore[call-arg]
        app_env="test",
        database_url=None,
        rate_limit_enabled=True,
        rate_limit_compute_per_minute=2,
        trust_proxy_headers=True,
        trusted_proxy_hops=1,
    )
    proxy_client = TestClient(create_app(settings_override=proxy_cfg))
    # Real client IP appended by proxy on the right is 203.0.113.77; attacker spoofs leftmost IP each call
    assert (
        proxy_client.post(
            "/api/estimate",
            json=body,
            headers={"X-Forwarded-For": "1.1.1.1, 203.0.113.77"},
        ).status_code
        == 200
    )
    assert (
        proxy_client.post(
            "/api/estimate",
            json=body,
            headers={"X-Forwarded-For": "2.2.2.2, 203.0.113.77"},
        ).status_code
        == 200
    )
    blocked_proxy = proxy_client.post(
        "/api/estimate",
        json=body,
        headers={"X-Forwarded-For": "3.3.3.3, 203.0.113.77"},
    )
    assert blocked_proxy.status_code == 429


def test_edit_token_never_logged_or_leaked_in_urls_or_responses(
    caplog: pytest.LogCaptureFixture,
) -> None:
    engine = get_engine()
    if engine is None:
        pytest.skip("DATABASE_URL not configured")

    caplog.set_level(logging.DEBUG)
    live_client = TestClient(app)

    created = live_client.post(
        "/api/scenarios",
        json={
            "title": "Token Hygiene Gate Check",
            "source_module": "architect",
            "is_public": True,
            "workload": {
                "users": 100,
                "hourly_traffic_rps": [40.0] * 24,
                "storage_gb": 50.0,
                "data_out_gb": 20.0,
            },
        },
    )
    assert created.status_code == 201
    data = created.json()
    sc_id = data["id"]
    slug = data["share_slug"]
    token = data["edit_token"]

    try:
        assert "cwt_" not in slug
        live_client.get(f"/api/scenarios/share/{slug}")
        live_client.patch(
            f"/api/scenarios/{sc_id}",
            json={"title": "Token Hygiene Updated"},
            headers={"X-Scenario-Edit-Token": token},
        )
        live_client.delete(
            f"/api/scenarios/{sc_id}",
            headers={"X-Scenario-Edit-Token": token},
        )

        # Confirm raw edit token never appears in any captured log message
        full_logs = "\n".join(rec.getMessage() for rec in caplog.records)
        assert token not in full_logs
        assert "cwt_" not in full_logs
    finally:
        with engine.begin() as conn:
            conn.execute(text("DELETE FROM scenarios WHERE id = :id"), {"id": sc_id})
