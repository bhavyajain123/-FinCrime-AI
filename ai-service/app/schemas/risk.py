
from pydantic import BaseModel, Field


class RiskResponse(BaseModel):
    transaction_id: str
    risk_score: float
    risk_level: str
    reasons: list[str] = Field(default_factory=list)
