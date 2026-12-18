"""RepoLens untrusted GitHub & manifest analysis endpoint."""

from fastapi import APIRouter, Depends

from app.api.deps import get_app_settings
from app.core.config import Settings
from app.modules.repolens.service import analyze_repository
from app.schemas.estimation import RepoLensRequest, RepoLensResponse

router = APIRouter(prefix="/api/repolens", tags=["RepoLens"])


@router.post(
    "/analyze",
    response_model=RepoLensResponse,
    summary="Statically inspect repository manifests (never executing code) and synthesize architecture & cost estimate",
)
async def inspect_repository(
    payload: RepoLensRequest,
    settings: Settings = Depends(get_app_settings),
) -> RepoLensResponse:
    return await analyze_repository(payload, settings=settings)
