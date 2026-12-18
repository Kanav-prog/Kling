"""Core workload cost estimation and architecture recommendation endpoint."""

from fastapi import APIRouter

from app.schemas.common import WorkloadInput
from app.schemas.estimation import EstimateResponse
from app.services.estimation_service import evaluate_workload_estimate

router = APIRouter(prefix="/api", tags=["Cost Estimation & Cloud Architect"])


@router.post(
    "/estimate",
    response_model=EstimateResponse,
    summary="Compute deterministic cost breakdown, service/deployment recommendation, elasticity preview, and 36-month break-even",
)
def create_cost_estimate(workload: WorkloadInput) -> EstimateResponse:
    return evaluate_workload_estimate(workload)
