"""Health check and official system rate-card catalog endpoints."""

from fastapi import APIRouter, Depends

from app.api.deps import get_app_settings
from app.core.config import Settings
from app.schemas.health import HealthResponse, SystemCatalogResponse
from app.services.health_service import build_health_response, build_system_catalog_response

router = APIRouter(tags=["System & Health"])


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="System health, problem metadata, commit SHA, and PostgreSQL connectivity",
)
def get_health(settings: Settings = Depends(get_app_settings)) -> HealthResponse:
    return build_health_response(settings)


@router.get(
    "/api/health",
    response_model=HealthResponse,
    include_in_schema=False,
)
def get_api_health_alias(settings: Settings = Depends(get_app_settings)) -> HealthResponse:
    return build_health_response(settings)


@router.get(
    "/api/system/catalog",
    response_model=SystemCatalogResponse,
    summary="Official Problem Statement 2 parameters and ABES Cloud rate card",
)
def get_system_catalog() -> SystemCatalogResponse:
    return build_system_catalog_response()
