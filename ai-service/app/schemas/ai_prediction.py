
from pydantic import BaseModel, Field, ConfigDict


class TransactionPredictionRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    transaction_id: str = Field(min_length=1)
    amount: float = Field(gt=0, description="Transaction amount in INR")
    transaction_type: str = Field(min_length=1)
    channel: str = Field(min_length=1)
    country: str = Field(default="IN", min_length=2, max_length=2)
