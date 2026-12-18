"""Phase 3 Security Hardening Tests: Scenario Edit-Token Ownership & Sliding-Window Rate Limiting."""

import hashlib
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.core.config import Settings
from app.core.database import get_engine
from app.core.security import generate_scenario_edit_token, verify_scenario_edit_token
from app.core.errors import ScenarioForbiddenError, ScenarioUnauthorizedError
from app.main import app, create_app
import pytest


def test_edit_token_cryptographic_generation_and_verification() -> None:
    raw_token, digest = generate_scenario_edit_token()
    assert raw_token.startswith("cwt_")
    assert len(raw_token) >= 44
    assert len(digest) == 64
    assert digest == hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    assert raw_token != digest

    # Valid token passes
    verify_scenario_edit_token(raw_token, digest)

    # Missing token raises 401
    with pytest.raises(ScenarioUnauthorizedError):
        verify_scenario_edit_token(None, digest)
    with pytest.raises(ScenarioUnauthorizedError):
        verify_scenario_edit_token("   ", digest)

    # Wrong token raises 403
    with pytest.raises(ScenarioForbiddenError):
        verify_scenario_edit_token("cwt_forged_attacker_token_value_1234567890", digest)


def test_rate_limiting_enforced_with_retry_after_header() -> None:
    strict_cfg = Settings(
        _env_file=None,  # type: ignore[call-arg]
        app_env="test",
        database_url=None,
        rate_limit_enabled=True,
        rate_limit_compute_per_minute=2,
        rate_limit_repolens_per_minute=1,
    )
    limited_client = TestClient(create_app(settings_override=strict_cfg))

    payload = {
        "users": 100,
        "hourly_traffic_rps": [50.0] * 24,
        "storage_gb": 20.0,
        "data_out_gb": 10.0,
    }
    assert limited_client.post("/api/estimate", json=payload).status_code == 200
    assert limited_client.post("/api/estimate", json=payload).status_code == 200

    blocked = limited_client.post("/api/estimate", json=payload)
    assert blocked.status_code == 429
    assert blocked.json()["error"]["code"] == "RATE_LIMIT_EXCEEDED"
    assert "Retry-After" in blocked.headers
    assert int(blocked.headers["Retry-After"]) >= 1

    # RepoLens independent bucket (1 req/min)
    repo_payload = {
        "manifest_files": [{"path": "package.json", "content": '{"dependencies":{"next":"15.5.31"}}'}],
        "expected_users": 100,
        "expected_peak_rps": 50.0,
    }
    assert limited_client.post("/api/repolens/analyze", json=repo_payload).status_code == 200
    repo_blocked = limited_client.post("/api/repolens/analyze", json=repo_payload)
    assert repo_blocked.status_code == 429
    assert repo_blocked.json()["error"]["code"] == "RATE_LIMIT_EXCEEDED"


def test_live_scenario_edit_token_ownership_and_unauthorized_rejection() -> None:
    engine = get_engine()
    if engine is None:
        pytest.skip("DATABASE_URL not configured")

    live_client = TestClient(app)
    create_resp = live_client.post(
        "/api/scenarios",
        json={
            "title": "Ownership Guard Probe",
            "description": "Verifying SHA-256 edit token guard",
            "source_module": "architect",
            "is_public": True,
            "workload": {
                "users": 180,
                "hourly_traffic_rps": [60.0] * 24,
                "storage_gb": 80.0,
                "data_out_gb": 30.0,
                "requires_os_control": False,
                "requires_campus_data": False,
            },
        },
    )
    assert create_resp.status_code == 201, create_resp.text
    created = create_resp.json()
    sc_id = created["id"]
    slug = created["share_slug"]
    edit_token = created["edit_token"]
    assert edit_token.startswith("cwt_")

    try:
        # 1. Verify DB stores ONLY SHA-256 hash, never raw token
        expected_hash = hashlib.sha256(edit_token.encode("utf-8")).hexdigest()
        with engine.connect() as conn:
            stored_hash = conn.execute(
                text("SELECT edit_token_hash FROM scenarios WHERE id = :id"),
                {"id": sc_id},
            ).scalar()
        assert stored_hash == expected_hash
        assert stored_hash != edit_token

        # 2. Verify public GET endpoints NEVER leak edit_token or edit_token_hash
        for get_url in ("/api/scenarios", f"/api/scenarios/{sc_id}", f"/api/scenarios/share/{slug}"):
            pub_resp = live_client.get(get_url)
            assert pub_resp.status_code == 200
            raw_text = pub_resp.text
            assert edit_token not in raw_text
            assert expected_hash not in raw_text
            assert "edit_token" not in raw_text

        # 3. Unauthorized PATCH / DELETE (missing token -> 401)
        assert (
            live_client.patch(f"/api/scenarios/{sc_id}", json={"title": "Hijacked"}).status_code == 401
        )
        assert live_client.delete(f"/api/scenarios/{sc_id}").status_code == 401

        # 4. Forbidden PATCH / DELETE (forged token -> 403)
        bad_headers = {"X-Scenario-Edit-Token": "cwt_invalid_forged_token_999999999999"}
        assert (
            live_client.patch(
                f"/api/scenarios/{sc_id}",
                json={"title": "Hijacked"},
                headers=bad_headers,
            ).status_code
            == 403
        )
        assert live_client.delete(f"/api/scenarios/{sc_id}", headers=bad_headers).status_code == 403

        # 5. Authorized PATCH with creator token -> 200
        owner_headers = {"X-Scenario-Edit-Token": edit_token}
        ok_patch = live_client.patch(
            f"/api/scenarios/{sc_id}",
            json={"title": "Authorized Owner Update"},
            headers=owner_headers,
        )
        assert ok_patch.status_code == 200
        assert ok_patch.json()["title"] == "Authorized Owner Update"
        assert "edit_token" not in ok_patch.json()

        # 6. Authorized DELETE with creator token -> 204
        ok_del = live_client.delete(f"/api/scenarios/{sc_id}", headers=owner_headers)
        assert ok_del.status_code == 204
    finally:
        with engine.begin() as conn:
            conn.execute(text("DELETE FROM scenarios WHERE id = :id"), {"id": sc_id})
