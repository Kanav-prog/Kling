"""SQLAlchemy 2.x PostgreSQL repository for saved scenarios and shareable slugs."""

from decimal import Decimal
import secrets
import string
from typing import Any
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.scenario import Scenario, ScenarioEvaluation, ScenarioWorkload
from app.schemas.common import WorkloadInput
from app.schemas.estimation import EstimateResponse

_SLUG_ALPHABET = string.ascii_lowercase + string.digits


def _generate_share_slug(length: int = 10) -> str:
    return "cw-" + "".join(secrets.choice(_SLUG_ALPHABET) for _ in range(length))


class ScenarioRepository:
    """Stateless repository operating on an injected SQLAlchemy PostgreSQL Session."""

    def __init__(self, session: Session) -> None:
        self.session = session

    def create(
        self,
        title: str,
        description: str | None,
        source_module: str,
        is_public: bool,
        workload: WorkloadInput,
        estimate: EstimateResponse,
    ) -> Scenario:
        slug = _generate_share_slug()
        while self.get_by_share_slug(slug) is not None:
            slug = _generate_share_slug()

        scenario = Scenario(
            share_slug=slug,
            title=title.strip(),
            description=description.strip() if description else None,
            source_module=source_module,
            is_public=is_public,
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
