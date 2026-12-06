from fastapi import APIRouter

router=APIRouter()

@router.get("/risk/score")
def get_model_metrics():
    return{
        "message":"Model metrics endpoint ready",
        "status":"pending_metrics"
    }