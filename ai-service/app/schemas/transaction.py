
from datetime import datetime

from pydantic import BaseModel, Field


class TransactionSchema(BaseModel):
    transaction_id: str
    customer_id: str
    account_id: str
    amount: float = Field(gt=0)
    currency: str = "INR"
    transaction_type: str
    timestamp: datetime
    merchant_id: str | None = None
    channel: str | None = None
    country: str | None = None
