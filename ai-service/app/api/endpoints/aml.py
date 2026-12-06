
import pandas as pd

from fastapi import APIRouter, HTTPException

from app.schemas.ai_prediction import TransactionPredictionRequest
from app.models.aml.predict import predict_aml as run_aml_prediction
from app.models.aml.model_loader import load_aml_model


router = APIRouter()


@router.post("/aml/detect")
def detect_aml(payload: TransactionPredictionRequest):
    try:
        features = pd.DataFrame([{
            "amount": payload.amount,
            "transaction_type": payload.transaction_type,
            "channel": payload.channel,
            "country": payload.country,
        }])

        result = run_aml_prediction(features).iloc[0]
        bundle = load_aml_model()

        prediction = int(result["aml_prediction"])
        probability = float(result["aml_probability"])

        return {
            "success": True,
            "transaction_id": payload.transaction_id,
            "prediction": prediction,
            "aml_detected": prediction == 1,
            "aml_probability": round(probability, 6),
            "model_name": bundle.get("model_name", "aml-random-forest"),
            "model_version": bundle.get("model_version", "1.0")
        }

    except FileNotFoundError:
        raise HTTPException(
            status_code=503,
            detail="AML model is not available"
        )
