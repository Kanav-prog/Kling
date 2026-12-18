"""Add edit_token_hash column to scenarios for creator-only mutation ownership.

Revision ID: 0002_scenario_edit_token
Revises: 0001_initial_cloudwise_schema
Create Date: 2026-12-19 02:36:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0002_scenario_edit_token"
down_revision: Union[str, None] = "0001_initial_cloudwise_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "scenarios",
        sa.Column("edit_token_hash", sa.String(length=64), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("scenarios", "edit_token_hash")
