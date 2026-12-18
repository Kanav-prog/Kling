"""Initial CLOUDWISE relational schema for scenarios, workloads, evaluations, and comparisons.

Revision ID: 0001_initial_cloudwise_schema
Revises: None
Create Date: 2026-12-19 01:15:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0001_initial_cloudwise_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "scenarios",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("share_slug", sa.String(length=24), nullable=False),
        sa.Column("title", sa.String(length=140), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("source_module", sa.String(length=32), nullable=False),
        sa.Column("is_public", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "source_module IN ('architect', 'repolens', 'cloudopt', 'elasticity')",
            name=op.f("ck_scenarios_valid_source_module"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_scenarios")),
    )
    op.create_index("ix_scenarios_created_at_desc", "scenarios", ["created_at"], unique=False)
    op.create_index(op.f("ix_scenarios_share_slug"), "scenarios", ["share_slug"], unique=True)

    op.create_table(
        "scenario_workloads",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("scenario_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("active_users", sa.Integer(), nullable=False),
        sa.Column("hourly_traffic_rps", sa.JSON(), nullable=False),
        sa.Column("storage_gb", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("data_out_gb", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("requires_os_control", sa.Boolean(), nullable=False),
        sa.Column("requires_campus_data", sa.Boolean(), nullable=False),
        sa.Column("peak_rps", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("avg_rps", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.CheckConstraint("active_users >= 1", name=op.f("ck_scenario_workloads_positive_active_users")),
        sa.CheckConstraint("storage_gb >= 0", name=op.f("ck_scenario_workloads_non_negative_storage_gb")),
        sa.CheckConstraint("data_out_gb >= 0", name=op.f("ck_scenario_workloads_non_negative_data_out_gb")),
        sa.CheckConstraint("peak_rps >= 0", name=op.f("ck_scenario_workloads_non_negative_peak_rps")),
        sa.CheckConstraint("avg_rps >= 0", name=op.f("ck_scenario_workloads_non_negative_avg_rps")),
        sa.ForeignKeyConstraint(
            ["scenario_id"],
            ["scenarios.id"],
            name=op.f("fk_scenario_workloads_scenario_id_scenarios"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_scenario_workloads")),
    )
    op.create_index(
        op.f("ix_scenario_workloads_scenario_id"),
        "scenario_workloads",
        ["scenario_id"],
        unique=True,
    )

    op.create_table(
        "scenario_evaluations",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("scenario_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("recommended_service_model", sa.String(length=64), nullable=False),
        sa.Column("recommended_deployment_model", sa.String(length=64), nullable=False),
        sa.Column("optimal_monthly_cost_inr", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("evaluation_payload", sa.JSON(), nullable=False),
        sa.Column("evaluated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "optimal_monthly_cost_inr >= 0",
            name=op.f("ck_scenario_evaluations_non_negative_optimal_cost"),
        ),
        sa.ForeignKeyConstraint(
            ["scenario_id"],
            ["scenarios.id"],
            name=op.f("fk_scenario_evaluations_scenario_id_scenarios"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_scenario_evaluations")),
    )
    op.create_index(
        "ix_scenario_evaluations_scenario_evaluated",
        "scenario_evaluations",
        ["scenario_id", "evaluated_at"],
        unique=False,
    )

    op.create_table(
        "scenario_comparison_sets",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("share_slug", sa.String(length=24), nullable=False),
        sa.Column("title", sa.String(length=140), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_scenario_comparison_sets")),
    )
    op.create_index(
        op.f("ix_scenario_comparison_sets_share_slug"),
        "scenario_comparison_sets",
        ["share_slug"],
        unique=True,
    )

    op.create_table(
        "scenario_comparison_items",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("comparison_set_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("scenario_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("display_order", sa.Integer(), nullable=False),
        sa.CheckConstraint(
            "display_order >= 0",
            name=op.f("ck_scenario_comparison_items_non_negative_display_order"),
        ),
        sa.ForeignKeyConstraint(
            ["comparison_set_id"],
            ["scenario_comparison_sets.id"],
            name=op.f("fk_scenario_comparison_items_comparison_set_id_scenario_comparison_sets"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["scenario_id"],
            ["scenarios.id"],
            name=op.f("fk_scenario_comparison_items_scenario_id_scenarios"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_scenario_comparison_items")),
        sa.UniqueConstraint("comparison_set_id", "scenario_id", name="uq_comparison_scenario"),
    )
    op.create_index(
        op.f("ix_scenario_comparison_items_comparison_set_id"),
        "scenario_comparison_items",
        ["comparison_set_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_scenario_comparison_items_scenario_id"),
        "scenario_comparison_items",
        ["scenario_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_scenario_comparison_items_scenario_id"), table_name="scenario_comparison_items")
    op.drop_index(op.f("ix_scenario_comparison_items_comparison_set_id"), table_name="scenario_comparison_items")
    op.drop_table("scenario_comparison_items")
    op.drop_index(op.f("ix_scenario_comparison_sets_share_slug"), table_name="scenario_comparison_sets")
    op.drop_table("scenario_comparison_sets")
    op.drop_index("ix_scenario_evaluations_scenario_evaluated", table_name="scenario_evaluations")
    op.drop_table("scenario_evaluations")
    op.drop_index(op.f("ix_scenario_workloads_scenario_id"), table_name="scenario_workloads")
    op.drop_table("scenario_workloads")
    op.drop_index(op.f("ix_scenarios_share_slug"), table_name="scenarios")
    op.drop_index("ix_scenarios_created_at_desc", table_name="scenarios")
    op.drop_table("scenarios")
