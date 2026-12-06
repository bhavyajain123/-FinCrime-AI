from fastapi import APIRouter

router=APIRouter()

@router.get("/risk/score")
def calculate_risk():
    return{
        "message":"Risk scoring endpoint ready",
        "status":"pending_engine"
    }