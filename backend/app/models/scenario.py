"""Relational PostgreSQL models for CLOUDWISE scenarios, workloads, evaluations, and comparisons."""

from datetime import datetime, timezone
from decimal import Decimal
from typing import Any
import uuid

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class Scenario(Base, TimestampMixin):
    """Saved architecture & cost scenario persisted in Neon PostgreSQL."""

    __tablename__ = "scenarios"
    __table_args__ = (
        CheckConstraint(
            "source_module IN ('architect', 'repolens', 'cloudopt', 'elasticity')",
            name="valid_source_module",
        ),
        Index("ix_scenarios_created_at_desc", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    share_slug: Mapped[str] = mapped_column(String(24), unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(140), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    source_module: Mapped[str] = mapped_column(String(32), nullable=False, default="architect")
    is_public: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    edit_token_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)

    workload: Mapped["ScenarioWorkload"] = relationship(
        back_populates="scenario",
        uselist=False,
        cascade="all, delete-orphan",
        lazy="joined",
    )
    evaluations: Mapped[list["ScenarioEvaluation"]] = relationship(
        back_populates="scenario",
        cascade="all, delete-orphan",
        order_by="desc(ScenarioEvaluation.evaluated_at)",
        lazy="selectin",
    )


class ScenarioWorkload(Base):
    """Normalized workload specification linked 1-to-1 with a Scenario."""

    __tablename__ = "scenario_workloads"
    __table_args__ = (
        CheckConstraint("active_users >= 1", name="positive_active_users"),
        CheckConstraint("storage_gb >= 0", name="non_negative_storage_gb"),
        CheckConstraint("data_out_gb >= 0", name="non_negative_data_out_gb"),
        CheckConstraint("peak_rps >= 0", name="non_negative_peak_rps"),
        CheckConstraint("avg_rps >= 0", name="non_negative_avg_rps"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    scenario_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("scenarios.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True,
    )
    active_users: Mapped[int] = mapped_column(Integer, nullable=False)
    hourly_traffic_rps: Mapped[list[float]] = mapped_column(JSON, nullable=False)
    storage_gb: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    data_out_gb: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    requires_os_control: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    requires_campus_data: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    peak_rps: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    avg_rps: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)

    scenario: Mapped["Scenario"] = relationship(back_populates="workload")


class ScenarioEvaluation(Base):
    """Deterministic engine evaluation snapshot persisted for auditability & comparison."""

    __tablename__ = "scenario_evaluations"
    __table_args__ = (
        CheckConstraint("optimal_monthly_cost_inr >= 0", name="non_negative_optimal_cost"),
        Index("ix_scenario_evaluations_scenario_evaluated", "scenario_id", "evaluated_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    scenario_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("scenarios.id", ondelete="CASCADE"),
        nullable=False,
    )
    recommended_service_model: Mapped[str] = mapped_column(String(64), nullable=False)
    recommended_deployment_model: Mapped[str] = mapped_column(String(64), nullable=False)
    optimal_monthly_cost_inr: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    evaluation_payload: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    evaluated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    scenario: Mapped["Scenario"] = relationship(back_populates="evaluations")


class ScenarioComparisonSet(Base, TimestampMixin):
    """Named side-by-side comparison collection referencing saved scenarios."""

    __tablename__ = "scenario_comparison_sets"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    share_slug: Mapped[str] = mapped_column(String(24), unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(140), nullable=False)

    items: Mapped[list["ScenarioComparisonItem"]] = relationship(
        back_populates="comparison_set",
        cascade="all, delete-orphan",
        order_by="ScenarioComparisonItem.display_order",
        lazy="selectin",
    )


class ScenarioComparisonItem(Base):
    """Join entity linking scenarios into a comparison set with explicit ordering."""

    __tablename__ = "scenario_comparison_items"
    __table_args__ = (
        UniqueConstraint("comparison_set_id", "scenario_id", name="uq_comparison_scenario"),
        CheckConstraint("display_order >= 0", name="non_negative_display_order"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    comparison_set_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("scenario_comparison_sets.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    scenario_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("scenarios.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    comparison_set: Mapped["ScenarioComparisonSet"] = relationship(back_populates="items")
    scenario: Mapped["Scenario"] = relationship(lazy="joined")
