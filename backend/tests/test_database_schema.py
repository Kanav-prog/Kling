"""Tests verifying SQLAlchemy 2.x PostgreSQL relational metadata and Alembic offline migration SQL."""

from pathlib import Path
import subprocess

from app.models import Base


def test_sqlalchemy_relational_metadata_contains_required_tables_and_fks() -> None:
    tables = set(Base.metadata.tables.keys())
    assert {
        "scenarios",
        "scenario_workloads",
        "scenario_evaluations",
        "scenario_comparison_sets",
        "scenario_comparison_items",
    }.issubset(tables)

    workload_fks = [fk.target_fullname for fk in Base.metadata.tables["scenario_workloads"].foreign_keys]
    assert "scenarios.id" in workload_fks

    eval_fks = [fk.target_fullname for fk in Base.metadata.tables["scenario_evaluations"].foreign_keys]
    assert "scenarios.id" in eval_fks


def test_alembic_offline_sql_generation_for_postgresql() -> None:
    backend_dir = Path(__file__).resolve().parents[1]
    alembic_bin = backend_dir / ".venv" / "bin" / "alembic"
    completed = subprocess.run(
        [str(alembic_bin), "upgrade", "head", "--sql"],
        cwd=str(backend_dir),
        env={
            "PATH": "/usr/bin:/bin",
            "DATABASE_URL": "postgresql+psycopg://user:pass@localhost:5432/cloudwise_verify",
        },
        capture_output=True,
        text=True,
        check=False,
    )
    assert completed.returncode == 0, completed.stderr
    assert "CREATE TABLE scenarios" in completed.stdout
    assert "CREATE TABLE scenario_workloads" in completed.stdout
    assert "CREATE TABLE scenario_evaluations" in completed.stdout
    assert "ON DELETE CASCADE" in completed.stdout
