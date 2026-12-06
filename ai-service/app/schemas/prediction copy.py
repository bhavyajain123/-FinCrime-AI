from pydantic import BaseModel

class ExplainationResponse(BaseModel):
     transaction_id: str
    explanation: str
    contributing_features: dict[str, float]