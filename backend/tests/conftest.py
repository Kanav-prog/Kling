"""Pytest fixtures for CLOUDWISE backend tests."""

from fastapi.testclient import TestClient
import pytest

from app.core.config import Settings
from app.main import create_app


@pytest.fixture()
def test_settings() -> Settings:
    return Settings(
        _env_file=None,  # type: ignore[call-arg]
        app_env="test",
        student_roll_number=None,
        problem_number=2,
        database_url=None,
        max_request_body_bytes=32_768,
    )


@pytest.fixture()
def client(test_settings: Settings) -> TestClient:
    app = create_app(settings_override=test_settings)
    return TestClient(app)


@pytest.fixture()
def sample_diurnal_curve() -> list[float]:
    return [
        40, 35, 30, 28, 32, 48,
        85, 140, 210, 260, 290, 310,
        295, 280, 300, 315, 290, 250,
        210, 175, 130, 95, 65, 50,
    ]
