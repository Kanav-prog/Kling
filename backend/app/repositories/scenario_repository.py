"""SQLAlchemy 2.x PostgreSQL repository for saved scenarios, updates, comparison sets, and shareable slugs."""

from datetime import datetime, timezone
from decimal import Decimal
import secrets
import string
from typing import Any
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import DatabaseUnavailableError
from app.models.scenario import (
    Scenario,
    ScenarioComparisonItem,
    ScenarioComparisonSet,
    ScenarioEvaluation,
    ScenarioWorkload,
)
from app.schemas.common import WorkloadInput
from app.schemas.estimation import EstimateResponse

_SLUG_ALPHABET = string.ascii_lowercase + string.digits


def _generate_share_slug(prefix: str = "cw", length: int = 10) -> str:
    return f"{prefix}-" + "".join(secrets.choice(_SLUG_ALPHABET) for _ in range(length))


class ScenarioRepository:
    """Stateless repository operating on an injected SQLAlchemy PostgreSQL Session."""

    def __init__(self, session: Session | None) -> None:
        if session is None:
            raise DatabaseUnavailableError(
                "DATABASE_URL is not configured. Configure a Neon PostgreSQL URL to enable cloud scenario storage."
            )
        self.session = session

    def create(
        self,
        title: str,
        description: str | None,
        source_module: str,
        is_public: bool,
        edit_token_hash: str,
        workload: WorkloadInput,
        estimate: EstimateResponse,
    ) -> Scenario:
        slug = _generate_share_slug("cw")
        while self.get_by_share_slug(slug) is not None:
            slug = _generate_share_slug("cw")

        scenario = Scenario(
            share_slug=slug,
            title=title.strip(),
            description=description.strip() if description else None,
            source_module=source_module,
            is_public=is_public,
            edit_token_hash=edit_token_hash,
        )
        peak_rps = Decimal(str(estimate.workload_metrics["peak_rps"]))
        avg_rps = Decimal(str(estimate.workload_metrics["average_rps"]))

        scenario.workload = ScenarioWorkload(
            active_users=workload.users,
            hourly_traffic_rps=list(workload.hourly_traffic_rps),
            storage_gb=Decimal(str(workload.storage_gb)),
            data_out_gb=Decimal(str(workload.data_out_gb)),
            requires_os_control=workload.requires_os_control,
            requires_campus_data=workload.requires_campus_data,
            peak_rps=peak_rps,
            avg_rps=avg_rps,
        )

        evaluation_payload: dict[str, Any] = estimate.model_dump(mode="json")
        scenario.evaluations.append(
            ScenarioEvaluation(
                recommended_service_model=estimate.recommendation.recommended_service_model,
                recommended_deployment_model=estimate.recommendation.recommended_deployment_model,
                optimal_monthly_cost_inr=Decimal(str(estimate.recommendation.estimated_monthly_cost_inr)),
                evaluation_payload=evaluation_payload,
            )
        )

        self.session.add(scenario)
        self.session.flush()
        self.session.refresh(scenario)
        return scenario

    def update(
        self,
        scenario: Scenario,
        title: str | None = None,
        description: str | None = None,
        is_public: bool | None = None,
        workload: WorkloadInput | None = None,
        estimate: EstimateResponse | None = None,
    ) -> Scenario:
        if title is not None:
            scenario.title = title.strip()
        if description is not None:
            scenario.description = description.strip() if description else None
        if is_public is not None:
            scenario.is_public = is_public

        if workload is not None and estimate is not None:
            wl = scenario.workload
            wl.active_users = workload.users
            wl.hourly_traffic_rps = list(workload.hourly_traffic_rps)
            wl.storage_gb = Decimal(str(workload.storage_gb))
            wl.data_out_gb = Decimal(str(workload.data_out_gb))
            wl.requires_os_control = workload.requires_os_control
            wl.requires_campus_data = workload.requires_campus_data
            wl.peak_rps = Decimal(str(estimate.workload_metrics["peak_rps"]))
            wl.avg_rps = Decimal(str(estimate.workload_metrics["average_rps"]))

            scenario.evaluations.insert(
                0,
                ScenarioEvaluation(
                    recommended_service_model=estimate.recommendation.recommended_service_model,
                    recommended_deployment_model=estimate.recommendation.recommended_deployment_model,
                    optimal_monthly_cost_inr=Decimal(
                        str(estimate.recommendation.estimated_monthly_cost_inr)
                    ),
                    evaluation_payload=estimate.model_dump(mode="json"),
                    evaluated_at=datetime.now(timezone.utc),
                ),
            )

        scenario.updated_at = datetime.now(timezone.utc)
        self.session.flush()
        self.session.refresh(scenario)
        return scenario

    def list_recent(self, limit: int = 30) -> list[Scenario]:
        stmt = select(Scenario).order_by(Scenario.created_at.desc()).limit(limit)
        return list(self.session.scalars(stmt).all())

    def get_by_id(self, scenario_id: uuid.UUID) -> Scenario | None:
        stmt = select(Scenario).where(Scenario.id == scenario_id)
        return self.session.scalars(stmt).first()

    def get_by_share_slug(self, share_slug: str) -> Scenario | None:
        stmt = select(Scenario).where(Scenario.share_slug == share_slug)
        return self.session.scalars(stmt).first()

    def delete(self, scenario: Scenario) -> None:
        self.session.delete(scenario)
        self.session.flush()

    def create_comparison_set(
        self,
        title: str,
        scenarios: list[Scenario],
    ) -> ScenarioComparisonSet:
        slug = _generate_share_slug("cmp")
        while self.get_comparison_set_by_slug(slug) is not None:
            slug = _generate_share_slug("cmp")

        comp = ScenarioComparisonSet(
            share_slug=slug,
            title=title.strip(),
        )
        for order_idx, sc in enumerate(scenarios):
            comp.items.append(
                ScenarioComparisonItem(
                    scenario_id=sc.id,
                    display_order=order_idx,
                )
            )

        self.session.add(comp)
        self.session.flush()
        self.session.refresh(comp)
        return comp

    def get_comparison_set_by_slug(self, share_slug: str) -> ScenarioComparisonSet | None:
        stmt = select(ScenarioComparisonSet).where(ScenarioComparisonSet.share_slug == share_slug)
        return self.session.scalars(stmt).first()
