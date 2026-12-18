"""Scenario Studio PostgreSQL persistence, creator-only mutation ownership, and comparison endpoints."""

import uuid
from fastapi import APIRouter, Depends, Header, Request, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_app_settings, get_db
from app.core.config import Settings
from app.core.rate_limit import enforce_rate_limit
from app.schemas.estimation import (
    ComparisonSetCreateRequest,
    ComparisonSetResponse,
    ScenarioCreatedResponse,
    ScenarioCreateRequest,
    ScenarioDetailResponse,
    ScenarioSummaryResponse,
    ScenarioUpdateRequest,
)
from app.services.scenario_service import (
    create_saved_comparison_set,
    create_saved_scenario,
    delete_saved_scenario,
    get_comparison_set_by_slug,
    get_scenario_by_id,
    get_scenario_by_slug,
    list_saved_scenarios,
    update_saved_scenario,
)

router = APIRouter(prefix="/api/scenarios", tags=["Scenario Studio"])


@router.get(
    "",
    response_model=list[ScenarioSummaryResponse],
    summary="List saved scenarios stored in PostgreSQL (read-only metadata)",
)
def list_scenarios(
    request: Request,
    settings: Settings = Depends(get_app_settings),
    db: Session | None = Depends(get_db),
) -> list[ScenarioSummaryResponse]:
    enforce_rate_limit(
        request,
        settings,
        bucket="scenario_read",
        max_per_minute=settings.rate_limit_scenario_read_per_minute,
    )
    return list_saved_scenarios(db)


@router.post(
    "",
    response_model=ScenarioCreatedResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Evaluate and persist a scenario in PostgreSQL, returning a one-time creator edit token",
)
def save_scenario(
    request: Request,
    payload: ScenarioCreateRequest,
    settings: Settings = Depends(get_app_settings),
    db: Session | None = Depends(get_db),
) -> ScenarioCreatedResponse:
    enforce_rate_limit(
        request,
        settings,
        bucket="scenario_write",
        max_per_minute=settings.rate_limit_scenario_write_per_minute,
    )
    return create_saved_scenario(db, payload)


@router.post(
    "/comparisons",
    response_model=ComparisonSetResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Persist a named multi-scenario comparison set with a read-only shareable slug",
)
def create_comparison(
    request: Request,
    payload: ComparisonSetCreateRequest,
    settings: Settings = Depends(get_app_settings),
    db: Session | None = Depends(get_db),
) -> ComparisonSetResponse:
    enforce_rate_limit(
        request,
        settings,
        bucket="scenario_write",
        max_per_minute=settings.rate_limit_scenario_write_per_minute,
    )
    return create_saved_comparison_set(db, payload)


@router.get(
    "/comparisons/{share_slug}",
    response_model=ComparisonSetResponse,
    summary="Retrieve a persisted side-by-side comparison set via read-only shareable slug",
)
def get_comparison(
    request: Request,
    share_slug: str,
    settings: Settings = Depends(get_app_settings),
    db: Session | None = Depends(get_db),
) -> ComparisonSetResponse:
    enforce_rate_limit(
        request,
        settings,
        bucket="scenario_read",
        max_per_minute=settings.rate_limit_scenario_read_per_minute,
    )
    return get_comparison_set_by_slug(db, share_slug)


@router.get(
    "/share/{share_slug}",
    response_model=ScenarioDetailResponse,
    summary="Retrieve a saved scenario via its read-only shareable URL slug",
)
def get_shared_scenario(
    request: Request,
    share_slug: str,
    settings: Settings = Depends(get_app_settings),
    db: Session | None = Depends(get_db),
) -> ScenarioDetailResponse:
    enforce_rate_limit(
        request,
        settings,
        bucket="scenario_read",
        max_per_minute=settings.rate_limit_scenario_read_per_minute,
    )
    return get_scenario_by_slug(db, share_slug)


@router.get(
    "/{scenario_id}",
    response_model=ScenarioDetailResponse,
    summary="Retrieve full saved scenario detail by UUID (read-only)",
)
def get_scenario(
    request: Request,
    scenario_id: uuid.UUID,
    settings: Settings = Depends(get_app_settings),
    db: Session | None = Depends(get_db),
) -> ScenarioDetailResponse:
    enforce_rate_limit(
        request,
        settings,
        bucket="scenario_read",
        max_per_minute=settings.rate_limit_scenario_read_per_minute,
    )
    return get_scenario_by_id(db, scenario_id)


@router.patch(
    "/{scenario_id}",
    response_model=ScenarioDetailResponse,
    summary="Update scenario metadata or workload (requires creator X-Scenario-Edit-Token)",
)
def patch_scenario(
    request: Request,
    scenario_id: uuid.UUID,
    payload: ScenarioUpdateRequest,
    x_scenario_edit_token: str | None = Header(default=None, alias="X-Scenario-Edit-Token"),
    settings: Settings = Depends(get_app_settings),
    db: Session | None = Depends(get_db),
) -> ScenarioDetailResponse:
    enforce_rate_limit(
        request,
        settings,
        bucket="scenario_write",
        max_per_minute=settings.rate_limit_scenario_write_per_minute,
    )
    return update_saved_scenario(db, scenario_id, payload, edit_token=x_scenario_edit_token)


@router.delete(
    "/{scenario_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a saved scenario from PostgreSQL (requires creator X-Scenario-Edit-Token)",
)
def remove_scenario(
    request: Request,
    scenario_id: uuid.UUID,
    x_scenario_edit_token: str | None = Header(default=None, alias="X-Scenario-Edit-Token"),
    settings: Settings = Depends(get_app_settings),
    db: Session | None = Depends(get_db),
) -> Response:
    enforce_rate_limit(
        request,
        settings,
        bucket="scenario_write",
        max_per_minute=settings.rate_limit_scenario_write_per_minute,
    )
    delete_saved_scenario(db, scenario_id, edit_token=x_scenario_edit_token)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
