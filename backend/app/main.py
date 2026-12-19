"""KLING FastAPI Application Entrypoint."""

from contextlib import asynccontextmanager
from collections.abc import AsyncIterator
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.router import api_router
from app.core.config import Settings, get_settings
from app.core.errors import register_exception_handlers
from app.core.logging import configure_logging
from app.core.rate_limit import SlidingWindowRateLimiter
from app.core.security import SecurityAndTelemetryMiddleware


def create_app(settings_override: Settings | None = None) -> FastAPI:
    """Application factory supporting deterministic test configuration overrides."""
    settings = settings_override or get_settings()
    configure_logging(settings.log_level)
    logger = logging.getLogger("cloudwise.startup")

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        logger.info(
            "Starting %s v%s (env=%s, problem=%d)",
            settings.app_name,
            settings.app_version,
            settings.app_env,
            settings.problem_number,
        )
        yield
        logger.info("Shutting down %s", settings.app_name)

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "KLING — Intelligent Cloud Infrastructure & Cost Optimization Platform API: "
            "Deterministic Architecture Recommendation, Cost Estimation, 24-Hour Elasticity Simulation, "
            "Repository Intelligence, and Infrastructure Optimization."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["*"],
        expose_headers=["X-Request-ID", "X-Response-Time-Ms", "Retry-After"],
    )
    app.add_middleware(
        SecurityAndTelemetryMiddleware,
        max_body_bytes=settings.max_request_body_bytes,
    )

    register_exception_handlers(app)
    app.state.settings = settings
    app.state.rate_limiter = SlidingWindowRateLimiter(window_seconds=60.0)
    app.include_router(api_router)
    return app


app = create_app()
