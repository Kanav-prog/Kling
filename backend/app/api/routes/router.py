"""Root FastAPI router aggregating all CLOUDWISE API route modules."""

from fastapi import APIRouter

from app.api.routes import cloudopt, elasticity, estimate, health, repolens, scenarios

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(estimate.router)
api_router.include_router(elasticity.router)
api_router.include_router(cloudopt.router)
api_router.include_router(repolens.router)
api_router.include_router(scenarios.router)
