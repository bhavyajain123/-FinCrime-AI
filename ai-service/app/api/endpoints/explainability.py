import pandas as pd

from fastapi import APIRouter, HTTPException

from app.schemas.ai_prediction import TransactionPredictionRequest
from app.models.fraud.model_loader import load_fraud_model
from app.models.aml.model_loader import load_aml_model
from app.explainability.shap_explainer import explain_prediction

router = APIRouter()


@router.post("/explainability/{model_type}")
def explain_transaction(
    model_type: str,
    payload: TransactionPredictionRequest,
):
    if model_type not in {"fraud", "aml"}:
        raise HTTPException(
            status_code=400,
            detail="model_type must be fraud or aml",
        )

    try:
        bundle = (
            load_fraud_model()
            if model_type == "fraud"
            else load_aml_model()
        )

        features = pd.DataFrame([{
            "amount": payload.amount,
            "transaction_type": payload.transaction_type,
            "channel": payload.channel,
            "country": payload.country,
        }])

        result = explain_prediction(bundle, features)

        return {
            "success": True,
            "transaction_id": payload.transaction_id,
            "model_type": model_type,
            "explanation": result,
        }

    except FileNotFoundError:
        raise HTTPException(
            status_code=503,
            detail=f"{model_type} model is not available",
        )
    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Explanation failed: {str(error)}",
        )