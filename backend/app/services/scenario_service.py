"""Scenario Studio persistence service backed by PostgreSQL with creator edit-token enforcement."""

import uuid
from sqlalchemy.orm import Session

from app.core.errors import DomainValidationError, ResourceNotFoundError
from app.core.security import generate_scenario_edit_token, verify_scenario_edit_token
from app.models.scenario import Scenario, ScenarioComparisonSet
from app.repositories.scenario_repository import ScenarioRepository
from app.schemas.estimation import (
    ComparisonSetCreateRequest,
    ComparisonSetResponse,
    ScenarioCreatedResponse,
    ScenarioCreateRequest,
    ScenarioDetailResponse,
    ScenarioSummaryResponse,
    ScenarioUpdateRequest,
)
from app.services.estimation_service import evaluate_workload_estimate


def _to_summary(scenario: Scenario) -> ScenarioSummaryResponse:
    if scenario.workload is None or not scenario.evaluations:
        raise ResourceNotFoundError("Scenario", str(scenario.id))
    wl = scenario.workload
    latest_eval = scenario.evaluations[0]
    return ScenarioSummaryResponse(
        id=scenario.id,
        share_slug=scenario.share_slug,
        title=scenario.title,
        description=scenario.description,
        source_module=scenario.source_module,
        is_public=scenario.is_public,
        active_users=wl.active_users,
        peak_rps=float(wl.peak_rps),
        avg_rps=float(wl.avg_rps),
        storage_gb=float(wl.storage_gb),
        data_out_gb=float(wl.data_out_gb),
        requires_os_control=wl.requires_os_control,
        requires_campus_data=wl.requires_campus_data,
        recommended_service_model=latest_eval.recommended_service_model,
        recommended_deployment_model=latest_eval.recommended_deployment_model,
        optimal_monthly_cost_inr=float(latest_eval.optimal_monthly_cost_inr),
        evaluation_count=len(scenario.evaluations),
        created_at=scenario.created_at,
        updated_at=scenario.updated_at,
    )


def _to_detail(scenario: Scenario) -> ScenarioDetailResponse:
    summary = _to_summary(scenario)
    latest_eval = scenario.evaluations[0]
    return ScenarioDetailResponse(
        **summary.model_dump(),
        hourly_traffic_rps=list(scenario.workload.hourly_traffic_rps),
        evaluation=latest_eval.evaluation_payload,
    )


def _to_comparison_response(comp: ScenarioComparisonSet) -> ComparisonSetResponse:
    details = [_to_detail(item.scenario) for item in comp.items if item.scenario is not None]
    return ComparisonSetResponse(
        id=comp.id,
        share_slug=comp.share_slug,
        title=comp.title,
        created_at=comp.created_at,
        scenarios=details,
    )


def create_saved_scenario(session: Session | None, payload: ScenarioCreateRequest) -> ScenarioCreatedResponse:
    repo = ScenarioRepository(session)
    raw_token, token_hash = generate_scenario_edit_token()
    estimate = evaluate_workload_estimate(payload.workload)
    created = repo.create(
        title=payload.title,
        description=payload.description,
        source_module=payload.source_module,
        is_public=payload.is_public,
        edit_token_hash=token_hash,
        workload=payload.workload,
        estimate=estimate,
    )
    detail = _to_detail(created)
    return ScenarioCreatedResponse(
        **detail.model_dump(),
        edit_token=raw_token,
    )


def update_saved_scenario(
    session: Session | None,
    scenario_id: uuid.UUID,
    payload: ScenarioUpdateRequest,
    edit_token: str | None,
) -> ScenarioDetailResponse:
    if (
        payload.title is None
        and payload.description is None
        and payload.is_public is None
        and payload.workload is None
    ):
        raise DomainValidationError("Provide at least one field to update (title, description, is_public, or workload).")

    repo = ScenarioRepository(session)
    scenario = repo.get_by_id(scenario_id)
    if scenario is None:
        raise ResourceNotFoundError("Scenario", str(scenario_id))

    verify_scenario_edit_token(provided_token=edit_token, stored_hash=scenario.edit_token_hash)

    estimate = evaluate_workload_estimate(payload.workload) if payload.workload is not None else None
    updated = repo.update(
        scenario=scenario,
        title=payload.title,
        description=payload.description,
        is_public=payload.is_public,
        workload=payload.workload,
        estimate=estimate,
    )
    return _to_detail(updated)


def list_saved_scenarios(session: Session | None) -> list[ScenarioSummaryResponse]:
    repo = ScenarioRepository(session)
    return [
        _to_summary(item)
        for item in repo.list_recent()
        if item.workload is not None and item.evaluations
    ]


def get_scenario_by_id(session: Session | None, scenario_id: uuid.UUID) -> ScenarioDetailResponse:
    repo = ScenarioRepository(session)
    scenario = repo.get_by_id(scenario_id)
    if scenario is None:
        raise ResourceNotFoundError("Scenario", str(scenario_id))
    return _to_detail(scenario)


def get_scenario_by_slug(session: Session | None, share_slug: str) -> ScenarioDetailResponse:
    repo = ScenarioRepository(session)
    scenario = repo.get_by_share_slug(share_slug)
    if scenario is None:
        raise ResourceNotFoundError("Shared scenario", share_slug)
    return _to_detail(scenario)


def delete_saved_scenario(
    session: Session | None,
    scenario_id: uuid.UUID,
    edit_token: str | None,
) -> None:
    repo = ScenarioRepository(session)
    scenario = repo.get_by_id(scenario_id)
    if scenario is None:
        raise ResourceNotFoundError("Scenario", str(scenario_id))
    verify_scenario_edit_token(provided_token=edit_token, stored_hash=scenario.edit_token_hash)
    repo.delete(scenario)


def create_saved_comparison_set(
    session: Session | None,
    payload: ComparisonSetCreateRequest,
) -> ComparisonSetResponse:
    repo = ScenarioRepository(session)
    resolved: list[Scenario] = []
    for sid in payload.scenario_ids:
        found = repo.get_by_id(sid)
        if found is None:
            raise ResourceNotFoundError("Scenario", str(sid))
        resolved.append(found)

    created = repo.create_comparison_set(title=payload.title, scenarios=resolved)
    return _to_comparison_response(created)


def get_comparison_set_by_slug(
    session: Session | None,
    share_slug: str,
) -> ComparisonSetResponse:
    repo = ScenarioRepository(session)
    comp = repo.get_comparison_set_by_slug(share_slug)
    if comp is None:
        raise ResourceNotFoundError("Comparison set", share_slug)
    return _to_comparison_response(comp)
