
import pandas as pd

from fastapi import APIRouter, HTTPException

from app.schemas.ai_prediction import TransactionPredictionRequest
from app.models.fraud.predict import predict_fraud as run_fraud_prediction
from app.models.fraud.model_loader import load_fraud_model


router = APIRouter()


@router.post("/fraud/predict")
def predict_fraud(payload: TransactionPredictionRequest):
    try:
        features = pd.DataFrame([{
            "amount": payload.amount,
            "transaction_type": payload.transaction_type,
            "channel": payload.channel,
            "country": payload.country,
        }])

        result = run_fraud_prediction(features).iloc[0]
        bundle = load_fraud_model()

        prediction = int(result["prediction"])
        probability = float(result["fraud_probability"])

        return {
            "success": True,
            "transaction_id": payload.transaction_id,
            "prediction": prediction,
            "fraud_detected": prediction == 1,
            "fraud_probability": round(probability, 6),
            "model_name": bundle.get("model_name", "fraud-random-forest"),
            "model_version": bundle.get("model_version", "1.0")
        }

    except FileNotFoundError:
        raise HTTPException(
            status_code=503,
            detail="Fraud model is not available"
        )
