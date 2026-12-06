from fastapi import APIRouter

from app.api.endpoints import (
    health,
    fraud,
    anomaly,
    aml,
    risk,
    explainability,
    model_metrics,
    sar,
)

api_router=APIRouter()

api_router.include_router( health.router,tags=["Health"])
api_router.include_router( fraud.router,tags=["Fraud"])
api_router.include_router( anomaly.router,tags=["Anomaly"])
api_router.include_router( aml.router,tags=["AML"])
api_router.include_router( risk.router,tags=["Risk"])
api_router.include_router( explainability.router,tags=["Explainability"])
api_router.include_router( model_metrics.router,tags=["Model Metrics"])
api_router.include_router(sar.router, tags=["SAR"])