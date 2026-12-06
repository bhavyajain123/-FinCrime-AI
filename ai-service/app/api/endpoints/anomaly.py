
import pandas as pd

from fastapi import APIRouter, HTTPException

from app.schemas.ai_prediction import TransactionPredictionRequest
from app.models.anomaly.predict import predict_anomaly as run_anomaly_prediction
from app.models.anomaly.model_loader import load_anomaly_model


router = APIRouter()


@router.post("/anomaly/detect")
def detect_anomaly(payload: TransactionPredictionRequest):
    try:
        features = pd.DataFrame([{
            "amount": payload.amount,
            "transaction_type": payload.transaction_type,
            "channel": payload.channel,
            "country": payload.country,
        }])

        result = run_anomaly_prediction(features).iloc[0]
        bundle = load_anomaly_model()

        prediction = int(result["anomaly_prediction"])
        score = float(result["anomaly_score"])

        return {
            "success": True,
            "transaction_id": payload.transaction_id,
            "prediction": prediction,
            "is_anomaly": prediction == -1,
            "anomaly_score": round(score, 6),
            "model_name": bundle.get(
                "model_name", "anomaly-isolation-forest"
            ),
            "model_version": bundle.get("model_version", "1.0")
        }

    except FileNotFoundError:
        raise HTTPException(
            status_code=503,
            detail="Anomaly model is not available"
        )
