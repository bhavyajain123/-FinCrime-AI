from pydantic import BaseModel

class PredictionResponse(BaseModel):
    transaction_id: str
    prediction: str
    probability: float
    model_name: str
    model_version: str