"""SQLAlchemy 2.x PostgreSQL engine, session management, and live connectivity probe.

Never substitutes SQLite or mock database connections for real PostgreSQL.
"""

from collections.abc import Generator
from dataclasses import dataclass
import logging
import time

from sqlalchemy import Engine, create_engine, text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings, get_settings
from app.core.errors import DatabaseUnavailableError

logger = logging.getLogger("cloudwise.database")

_engine_cache: dict[str, Engine] = {}


@dataclass(frozen=True)
class DatabaseHealthStatus:
    configured: bool
    connected: bool
    dialect: str
    latency_ms: float | None
    detail: str


def get_engine(settings: Settings | None = None) -> Engine | None:
    """Create or retrieve cached SQLAlchemy Engine for configured PostgreSQL URL."""
    cfg = settings or get_settings()
    uri = cfg.sqlalchemy_database_uri
    if not uri:
        return None

    if uri not in _engine_cache:
        connect_args: dict[str, object] = {}
        if uri.startswith("postgresql"):
            connect_args["connect_timeout"] = cfg.db_connect_timeout_seconds

        _engine_cache[uri] = create_engine(
            uri,
            pool_pre_ping=True,
            pool_recycle=300,
            pool_size=cfg.db_pool_size,
            max_overflow=cfg.db_max_overflow,
            connect_args=connect_args,
        )
    return _engine_cache[uri]


def get_db_session(settings: Settings | None = None) -> Generator[Session | None, None, None]:
    """FastAPI dependency yielding a transactional PostgreSQL session lazily.

    Yields None without raising before parameter validation when DATABASE_URL is
    unconfigured so malformed path/body inputs are rejected with 422 before any
    database connection is attempted.
    """
    engine = get_engine(settings)
    if engine is None:
        yield None
        return

    session_factory = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)
    session = session_factory()
    try:
        yield session
        session.commit()
    except SQLAlchemyError as exc:
        session.rollback()
        if isinstance(exc, IntegrityError):
            raise
        logger.warning("PostgreSQL session error: %s", exc.__class__.__name__)
        raise DatabaseUnavailableError(
            "Unable to communicate with the configured PostgreSQL database."
        ) from exc
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def check_database_health(settings: Settings | None = None) -> DatabaseHealthStatus:
    """Perform an authentic SELECT 1 round-trip against PostgreSQL when configured."""
    cfg = settings or get_settings()
    engine = get_engine(cfg)
    if engine is None:
        return DatabaseHealthStatus(
            configured=False,
            connected=False,
            dialect="postgresql",
            latency_ms=None,
            detail="DATABASE_URL not configured",
        )

    started = time.perf_counter()
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        latency_ms = round((time.perf_counter() - started) * 1000, 2)
        return DatabaseHealthStatus(
            configured=True,
            connected=True,
            dialect=engine.dialect.name,
            latency_ms=latency_ms,
            detail="Connected to PostgreSQL",
        )
    except SQLAlchemyError as exc:
        logger.warning("PostgreSQL health probe failed: %s", exc.__class__.__name__)
        return DatabaseHealthStatus(
            configured=True,
            connected=False,
            dialect=engine.dialect.name,
            latency_ms=None,
            detail=f"Connection failed ({exc.__class__.__name__})",
        )
