"""Elasticity Lab 24-hour auto-scaling simulation endpoint."""

from fastapi import APIRouter

from app.engines.elasticity.simulator import run_elasticity_simulation
from app.schemas.estimation import ElasticitySimulationRequest, ElasticitySimulationResult

router = APIRouter(prefix="/api/elasticity", tags=["Elasticity Lab"])


@router.post(
    "/simulate",
    response_model=ElasticitySimulationResult,
    summary="Run deterministic 24-hour auto-scaling simulation with configurable utilization target and scale-up delay",
)
def simulate_elasticity(payload: ElasticitySimulationRequest) -> ElasticitySimulationResult:
    return run_elasticity_simulation(
        hourly_traffic_rps=payload.hourly_traffic_rps,
        compute_option=payload.compute_option,
        target_utilization=payload.target_utilization,
        minimum_instances=payload.minimum_instances,
        scale_up_delay_hours=payload.scale_up_delay_hours,
    )
