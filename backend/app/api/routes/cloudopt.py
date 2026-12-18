"""CloudOpt infrastructure analysis and cost optimization endpoint."""

from fastapi import APIRouter

from app.modules.cloudopt.service import run_cloudopt_analysis
from app.schemas.estimation import CloudOptRequest, CloudOptResponse

router = APIRouter(prefix="/api/cloudopt", tags=["CloudOpt"])


@router.post(
    "/analyze",
    response_model=CloudOptResponse,
    summary="Analyze existing infrastructure deployment and generate deterministic savings & hybrid commitment plan",
)
def analyze_existing_infrastructure(payload: CloudOptRequest) -> CloudOptResponse:
    return run_cloudopt_analysis(payload)
