"""CloudOpt application service wrapper."""

from app.engines.optimization.optimizer import analyze_infrastructure_optimization
from app.schemas.estimation import CloudOptRequest, CloudOptResponse


def run_cloudopt_analysis(request: CloudOptRequest) -> CloudOptResponse:
    return analyze_infrastructure_optimization(request)
