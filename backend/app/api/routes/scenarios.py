"""Scenario Studio PostgreSQL persistence, updates, comparison sets, and shareable slug endpoints."""

import uuid
from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.schemas.estimation import (
    ComparisonSetCreateRequest,
    ComparisonSetResponse,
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
    summary="List saved scenarios stored in PostgreSQL",
)
def list_scenarios(db: Session = Depends(get_db)) -> list[ScenarioSummaryResponse]:
    return list_saved_scenarios(db)


@router.post(
    "",
    response_model=ScenarioDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Evaluate and persist a scenario in PostgreSQL with a unique shareable slug",
)
def save_scenario(
    payload: ScenarioCreateRequest,
    db: Session = Depends(get_db),
) -> ScenarioDetailResponse:
    return create_saved_scenario(db, payload)


@router.post(
    "/comparisons",
    response_model=ComparisonSetResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Persist a named multi-scenario comparison set with a shareable slug",
)
def create_comparison(
    payload: ComparisonSetCreateRequest,
    db: Session = Depends(get_db),
) -> ComparisonSetResponse:
    return create_saved_comparison_set(db, payload)


@router.get(
    "/comparisons/{share_slug}",
    response_model=ComparisonSetResponse,
    summary="Retrieve a persisted side-by-side comparison set via shareable slug",
)
def get_comparison(
    share_slug: str,
    db: Session = Depends(get_db),
) -> ComparisonSetResponse:
    return get_comparison_set_by_slug(db, share_slug)


@router.get(
    "/share/{share_slug}",
    response_model=ScenarioDetailResponse,
    summary="Retrieve a saved scenario via its shareable URL slug",
)
def get_shared_scenario(
    share_slug: str,
    db: Session = Depends(get_db),
) -> ScenarioDetailResponse:
    return get_scenario_by_slug(db, share_slug)


@router.get(
    "/{scenario_id}",
    response_model=ScenarioDetailResponse,
    summary="Retrieve full saved scenario detail by UUID",
)
def get_scenario(
    scenario_id: uuid.UUID,
    db: Session = Depends(get_db),
) -> ScenarioDetailResponse:
    return get_scenario_by_id(db, scenario_id)


@router.patch(
    "/{scenario_id}",
    response_model=ScenarioDetailResponse,
    summary="Update scenario metadata or workload and record a new deterministic evaluation snapshot",
)
def patch_scenario(
    scenario_id: uuid.UUID,
    payload: ScenarioUpdateRequest,
    db: Session = Depends(get_db),
) -> ScenarioDetailResponse:
    return update_saved_scenario(db, scenario_id, payload)


@router.delete(
    "/{scenario_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a saved scenario from PostgreSQL",
)
def remove_scenario(
    scenario_id: uuid.UUID,
    db: Session = Depends(get_db),
) -> Response:
    delete_saved_scenario(db, scenario_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
