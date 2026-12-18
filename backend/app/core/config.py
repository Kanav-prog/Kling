"""Application configuration managed via Pydantic Settings."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
REPO_ROOT_DIR = BACKEND_DIR.parent


class Settings(BaseSettings):
    """Validated runtime settings loaded from environment variables or .env."""

    model_config = SettingsConfigDict(
        env_file=(
            str(REPO_ROOT_DIR / ".env"),
            str(REPO_ROOT_DIR / ".env.local"),
            str(BACKEND_DIR / ".env"),
            str(BACKEND_DIR / ".env.local"),
        ),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "CLOUDWISE API"
    app_env: Literal["development", "staging", "production", "test"] = "development"
    app_version: str = "0.1.0"
    log_level: str = "INFO"

    host: str = "0.0.0.0"
    port: int = 8000

    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    # Hackathon submission telemetry — never invent roll_number or commit_hash
    student_roll_number: str | None = None
    problem_number: int = 2
    git_commit_sha: str | None = None
    render_git_commit: str | None = None

    # Neon PostgreSQL configuration — never substitute mock databases
    database_url: str | None = None
    db_pool_size: int = 5
    db_max_overflow: int = 10
    db_connect_timeout_seconds: int = 5

    # Untrusted input & security bounds
    max_request_body_bytes: int = 524_288  # 512 KB
    repolens_max_manifest_bytes: int = 65_536  # 64 KB per manifest file
    repolens_max_files_fetched: int = 12
    repolens_http_timeout_seconds: float = 6.0
    github_api_token: str | None = None

    # Endpoint rate limiting (sliding 60-second window per client IP)
    rate_limit_enabled: bool = True
    rate_limit_scenario_write_per_minute: int = 20
    rate_limit_scenario_read_per_minute: int = 120
    rate_limit_repolens_per_minute: int = 15
    rate_limit_compute_per_minute: int = 60

    # Reverse-proxy client IP strategy:
    # - "peer" (default): uses immediate socket peer IP only; ignores all forwarding headers.
    # - "render": trusts single validated CF-Connecting-IP only when arriving via trusted proxy peer CIDRs.
    client_ip_mode: Literal["peer", "render"] = "peer"
    trusted_proxy_cidrs: str = "127.0.0.1/32,::1/128,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16"

    @field_validator("student_roll_number", "git_commit_sha", "render_git_commit", "database_url", "github_api_token", mode="before")
    @classmethod
    def empty_string_to_none(cls, value: object) -> object:
        if isinstance(value, str):
            stripped = value.strip()
            return stripped if stripped else None
        return value

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def sqlalchemy_database_uri(self) -> str | None:
        """Normalize PostgreSQL URLs to SQLAlchemy 2.x psycopg v3 driver scheme."""
        if not self.database_url:
            return None
        raw = self.database_url.strip()
        if raw.startswith("postgres://"):
            return "postgresql+psycopg://" + raw[len("postgres://") :]
        if raw.startswith("postgresql://"):
            return "postgresql+psycopg://" + raw[len("postgresql://") :]
        return raw


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
