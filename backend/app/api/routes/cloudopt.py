"""CloudOpt infrastructure analysis and cost optimization endpoint."""

from fastapi import APIRouter, Depends, Request

from app.api.deps import get_app_settings
from app.core.config import Settings
from app.core.rate_limit import enforce_rate_limit
from app.modules.cloudopt.service import run_cloudopt_analysis
from app.schemas.estimation import CloudOptRequest, CloudOptResponse

router = APIRouter(prefix="/api/cloudopt", tags=["CloudOpt"])


@router.post(
    "/analyze",
    response_model=CloudOptResponse,
    summary="Analyze existing infrastructure deployment and generate deterministic savings & hybrid commitment plan",
)
def analyze_existing_infrastructure(
    request: Request,
    payload: CloudOptRequest,
    settings: Settings = Depends(get_app_settings),
) -> CloudOptResponse:
    enforce_rate_limit(
        request,
        settings,
        bucket="compute_estimate",
        max_per_minute=settings.rate_limit_compute_per_minute,
    )
    return run_cloudopt_analysis(payload)
