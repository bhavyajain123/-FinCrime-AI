
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class SARGenerationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    report_type: Literal["SAR", "STR"]
    case_reference: str = Field(min_length=1, max_length=100)

    customer_facts: dict[str, Any]
    account_facts: list[dict[str, Any]] = Field(default_factory=list)
    transaction_facts: list[dict[str, Any]] = Field(default_factory=list)

    risk_indicators: list[str] = Field(default_factory=list)
    additional_context: str | None = Field(
        default=None,
        max_length=3000
    )


class SARNarrative(BaseModel):
    model_config = ConfigDict(extra="forbid")

    executive_summary: str
    customer_profile: str
    account_activity: str
    suspicious_activity: str
    transaction_analysis: str

    risk_indicators: list[str] = Field(default_factory=list)
    supporting_facts: list[str] = Field(default_factory=list)
    missing_information: list[str] = Field(default_factory=list)
    analyst_review_notes: list[str] = Field(default_factory=list)


class SARGenerationResponse(BaseModel):
    success: bool
    case_reference: str
    report_type: Literal["SAR", "STR"]
    model_name: str
    narrative: SARNarrative
