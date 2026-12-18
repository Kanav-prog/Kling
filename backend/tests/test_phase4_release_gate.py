"""Phase 4 Final Release Gate & Render Proxy Client-IP Verification Tests."""

from decimal import Decimal
import logging
from fastapi.testclient import TestClient
import pytest
from sqlalchemy import text
from starlette.requests import Request

from app.core.config import Settings
from app.core.database import get_engine
from app.core.pricing_config import OFFICIAL_CATALOG
from app.core.rate_limit import extract_client_ip
from app.engines.elasticity.simulator import run_elasticity_simulation
from app.main import app, create_app
from app.schemas.estimation import ElasticitySimulationRequest


def _make_scope_request(
    peer_ip: str,
    headers: list[tuple[bytes, bytes]],
) -> Request:
    scope = {
        "type": "http",
        "method": "POST",
        "path": "/api/estimate",
        "headers": headers,
        "client": (peer_ip, 51234),
    }
    return Request(scope)


def test_official_ps2_parameters_and_rate_card_unchanged() -> None:
    p = OFFICIAL_CATALOG.parameters
    rc = OFFICIAL_CATALOG.rate_card

    assert p.target_utilization == Decimal("0.70")
    assert p.minimum_instances == 1
    assert p.scale_up_delay_hours == 1
    assert p.monthly_hours == 720
    assert p.simulation_hours == 24

    req_default = ElasticitySimulationRequest(hourly_traffic_rps=[50.0] * 24)
    assert req_default.target_utilization == 0.70
    assert req_default.minimum_instances == 1
    assert req_default.scale_up_delay_hours == 1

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

    sim = run_elasticity_simulation(curve, compute_option="iaas_small")
    assert sim.scale_up_delay_hours == 1
    assert sim.target_utilization_pct == 70.0
    assert sim.minimum_instances == 1

    assert sim.hourly_points[5].active_instances == 1
    assert sim.hourly_points[6].desired_instances == 4
    assert sim.hourly_points[6].active_instances == 1
    assert sim.hourly_points[6].pending_scale_up_instances == 3
    assert sim.hourly_points[7].active_instances == 4
    assert sim.hourly_points[7].pending_scale_up_instances == 0


def test_render_mode_independent_buckets_and_shared_bucket_per_client_ip() -> None:
    render_cfg = Settings(
        _env_file=None,  # type: ignore[call-arg]
        app_env="production",
        database_url=None,
        rate_limit_enabled=True,
        rate_limit_compute_per_minute=2,
        client_ip_mode="render",
    )
    client = TestClient(create_app(settings_override=render_cfg))
    body = {"users": 50, "hourly_traffic_rps": [30.0] * 24, "storage_gb": 10.0, "data_out_gb": 5.0}

    # Client IP A: 2 requests succeed, 3rd shares bucket and hits 429
    assert client.post("/api/estimate", json=body, headers={"CF-Connecting-IP": "203.0.113.10"}).status_code == 200
    assert client.post("/api/estimate", json=body, headers={"CF-Connecting-IP": "203.0.113.10"}).status_code == 200
    assert client.post("/api/estimate", json=body, headers={"CF-Connecting-IP": "203.0.113.10"}).status_code == 429

    # Client IP B: receives an independent bucket -> 2 requests succeed, 3rd hits 429
    assert client.post("/api/estimate", json=body, headers={"CF-Connecting-IP": "198.51.100.42"}).status_code == 200
    assert client.post("/api/estimate", json=body, headers={"CF-Connecting-IP": "198.51.100.42"}).status_code == 200
    assert client.post("/api/estimate", json=body, headers={"CF-Connecting-IP": "198.51.100.42"}).status_code == 429

    # Canonicalized IPv6 forms share the same bucket
    assert (
        client.post(
            "/api/estimate",
            json=body,
            headers={"CF-Connecting-IP": "2001:0db8:0000:0000:0000:0000:0000:0001"},
        ).status_code
        == 200
    )
    assert (
        client.post(
            "/api/estimate",
            json=body,
            headers={"CF-Connecting-IP": "2001:db8::1"},
        ).status_code
        == 200
    )
    assert (
        client.post(
            "/api/estimate",
            json=body,
            headers={"CF-Connecting-IP": "2001:db8::1"},
        ).status_code
        == 429
    )


def test_forged_xff_and_forged_cf_outside_render_are_ignored() -> None:
    body = {"users": 50, "hourly_traffic_rps": [30.0] * 24, "storage_gb": 10.0, "data_out_gb": 5.0}

    # 1. Default local/unknown mode ("peer"): forged CF-Connecting-IP, X-Forwarded-For, X-Real-IP are ALL ignored
    default_cfg = Settings(
        _env_file=None,  # type: ignore[call-arg]
        app_env="development",
        database_url=None,
        rate_limit_enabled=True,
        rate_limit_compute_per_minute=2,
    )
    assert default_cfg.client_ip_mode == "peer"
    local_client = TestClient(create_app(settings_override=default_cfg))

    assert (
        local_client.post(
            "/api/estimate",
            json=body,
            headers={
                "CF-Connecting-IP": "8.8.8.1",
                "X-Forwarded-For": "1.1.1.1",
                "X-Real-IP": "9.9.9.1",
            },
        ).status_code
        == 200
    )
    assert (
        local_client.post(
            "/api/estimate",
            json=body,
            headers={
                "CF-Connecting-IP": "8.8.8.2",
                "X-Forwarded-For": "1.1.1.2",
                "X-Real-IP": "9.9.9.2",
            },
        ).status_code
        == 200
    )
    # 3rd request from same socket peer is throttled despite rotating every proxy header
    spoof_attempt = local_client.post(
        "/api/estimate",
        json=body,
        headers={
            "CF-Connecting-IP": "8.8.8.3",
            "X-Forwarded-For": "1.1.1.3",
            "X-Real-IP": "9.9.9.3",
        },
    )
    assert spoof_attempt.status_code == 429

    # 2. In Render mode, forged X-Forwarded-For / X-Real-IP / True-Client-IP cannot alter identity
    render_cfg = Settings(
        _env_file=None,  # type: ignore[call-arg]
        app_env="production",
        database_url=None,
        rate_limit_enabled=True,
        rate_limit_compute_per_minute=2,
        client_ip_mode="render",
    )
    render_client = TestClient(create_app(settings_override=render_cfg))
    assert (
        render_client.post(
            "/api/estimate",
            json=body,
            headers={
                "CF-Connecting-IP": "198.51.100.77",
                "X-Forwarded-For": "100.64.0.1",
                "X-Real-IP": "100.64.0.1",
                "True-Client-IP": "100.64.0.1",
            },
        ).status_code
        == 200
    )
    assert (
        render_client.post(
            "/api/estimate",
            json=body,
            headers={
                "CF-Connecting-IP": "198.51.100.77",
                "X-Forwarded-For": "100.64.0.2",
                "X-Real-IP": "100.64.0.2",
                "True-Client-IP": "100.64.0.2",
            },
        ).status_code
        == 200
    )
    assert (
        render_client.post(
            "/api/estimate",
            json=body,
            headers={
                "CF-Connecting-IP": "198.51.100.77",
                "X-Forwarded-For": "100.64.0.3",
                "X-Real-IP": "100.64.0.3",
                "True-Client-IP": "100.64.0.3",
            },
        ).status_code
        == 429
    )

    # 3. Untrusted external socket peer in Render mode cannot spoof CF-Connecting-IP
    untrusted_peer_req = _make_scope_request(
        peer_ip="198.51.100.250",  # Public IP outside trusted_proxy_cidrs
        headers=[(b"cf-connecting-ip", b"8.8.4.4")],
    )
    assert extract_client_ip(untrusted_peer_req, render_cfg) == "peer:198.51.100.250"


def test_invalid_or_missing_cf_connecting_ip_rejected_with_sanitized_warning(
    caplog: pytest.LogCaptureFixture,
) -> None:
    render_cfg = Settings(
        _env_file=None,  # type: ignore[call-arg]
        app_env="production",
        database_url=None,
        client_ip_mode="render",
    )
    caplog.set_level(logging.WARNING, logger="cloudwise.ratelimit")

    invalid_cases: list[list[tuple[bytes, bytes]]] = [
        [],  # Missing header
        [(b"cf-connecting-ip", b"203.0.113.1, 203.0.113.2")],  # Comma-separated list
        [(b"cf-connecting-ip", b"203.0.113.1"), (b"cf-connecting-ip", b"203.0.113.2")],  # Duplicate headers
        [(b"cf-connecting-ip", b"not-a-valid-ip\r\nFAKE_LOG_LINE")],  # Malformed + CRLF log injection attempt
        [(b"cf-connecting-ip", b"203.0.113.1:8080")],  # Port suffix
        [(b"cf-connecting-ip", b"203.0.113.0/24")],  # CIDR range
        [(b"x-forwarded-for", b"203.0.113.99")],  # Missing CF-Connecting-IP with XFF present (must NOT trust XFF!)
    ]

    for hdrs in invalid_cases:
        caplog.clear()
        req = _make_scope_request(peer_ip="10.12.0.5", headers=hdrs)
        resolved = extract_client_ip(req, render_cfg)
        assert resolved == "peer:10.12.0.5"
        assert len(caplog.records) == 1
        msg = caplog.records[0].getMessage()
        assert "FAKE_LOG_LINE" not in msg
        assert "203.0.113.99" not in msg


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

        full_logs = "\n".join(rec.getMessage() for rec in caplog.records)
        assert token not in full_logs
        assert "cwt_" not in full_logs
    finally:
        with engine.begin() as conn:
            conn.execute(text("DELETE FROM scenarios WHERE id = :id"), {"id": sc_id})
