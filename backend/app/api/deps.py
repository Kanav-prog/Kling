"""FastAPI dependency providers."""

from collections.abc import Generator
from fastapi import Depends, Request
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db_session


def get_app_settings(request: Request) -> Settings:
    override = getattr(request.app.state, "settings", None)
    if isinstance(override, Settings):
        return override
    return get_settings()


def get_db(settings: Settings = Depends(get_app_settings)) -> Generator[Session | None, None, None]:
    yield from get_db_session(settings)
