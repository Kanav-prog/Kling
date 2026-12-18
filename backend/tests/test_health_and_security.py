"""Tests for GET /health, system catalog, Git SHA / Roll Number integrity, and error envelopes."""

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def test_health_endpoint_never_invents_roll_number(client: TestClient) -> None:
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["problem_number"] == 2
    assert data["roll_number"] is None
    assert data["roll_number_configured"] is False
    assert data["commit_hash_resolved"] is True
    assert isinstance(data["commit_hash"], str) and len(data["commit_hash"]) == 40
    assert data["database"]["configured"] is False
    assert data["database"]["connected"] is False
    assert "X-Request-ID" in resp.headers


def test_health_endpoint_reflects_configured_roll_and_commit() -> None:
    cfg = Settings(
        _env_file=None,  # type: ignore[call-arg]
        app_env="test",
        student_roll_number="2200320100999",
        git_commit_sha="a1b2c3d4e5f6",
        database_url=None,
    )
    custom_client = TestClient(create_app(settings_override=cfg))
    resp = custom_client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["roll_number"] == "2200320100999"
    assert body["roll_number_configured"] is True
    assert body["commit_hash"] == "a1b2c3d4e5f6"
    assert body["commit_hash_resolved"] is True


def test_system_catalog_matches_official_abes_rate_card(client: TestClient) -> None:
    resp = client.get("/api/system/catalog")
    assert resp.status_code == 200
    cat = resp.json()
    assert cat["currency"] == "INR"
    assert cat["parameters"]["target_utilization_pct"] == 70.0
    assert cat["parameters"]["minimum_instances"] == 1
    assert cat["parameters"]["scale_up_delay_hours"] == 1
    assert cat["parameters"]["monthly_hours"] == 720
    assert cat["reserved_discount_pct"] == 40.0
    assert cat["paas"]["hourly_rate_inr"] == 6.0
    assert cat["paas"]["capacity_rps_per_instance"] == 150
    assert cat["saas"]["monthly_rate_per_user_inr"] == 150.0
    assert cat["on_premise"]["initial_hardware_cost_inr"] == 240000.0
    assert cat["on_premise"]["amortization_months"] == 36
    assert cat["on_premise"]["monthly_upkeep_inr"] == 3000.0
    assert cat["storage_per_gb_month_inr"] == 2.0
    assert cat["data_transfer_out_per_gb_inr"] == 5.0


def test_database_url_normalization() -> None:
    s1 = Settings(database_url="postgres://user:pass@ep-cool.neon.tech/neondb?sslmode=require")
    assert s1.sqlalchemy_database_uri == "postgresql+psycopg://user:pass@ep-cool.neon.tech/neondb?sslmode=require"

    s2 = Settings(database_url="postgresql://user:pass@localhost:5432/cloudwise")
    assert s2.sqlalchemy_database_uri == "postgresql+psycopg://user:pass@localhost:5432/cloudwise"


def test_scenarios_returns_503_when_database_unconfigured(client: TestClient) -> None:
    resp = client.get("/api/scenarios")
    assert resp.status_code == 503
    err = resp.json()["error"]
    assert err["code"] == "DATABASE_UNAVAILABLE"


def test_payload_size_limit_enforced(client: TestClient) -> None:
    oversized = "x" * 40_000
    resp = client.post(
        "/api/repolens/analyze",
        content=oversized,
        headers={"Content-Type": "application/json"},
    )
    assert resp.status_code == 413
    assert resp.json()["error"]["code"] == "PAYLOAD_TOO_LARGE"
