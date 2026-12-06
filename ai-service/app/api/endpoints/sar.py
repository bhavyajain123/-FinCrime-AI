
import logging

from fastapi import APIRouter, HTTPException

from app.config import settings
from app.schemas.sar import (
    SARGenerationRequest,
    SARGenerationResponse,
)
from app.services.sar_service import generate_sar_narrative


router = APIRouter()
logger = logging.getLogger(__name__)


@router.post(
    "/sar/generate",
    response_model=SARGenerationResponse
)
def generate_sar(payload: SARGenerationRequest):

    if not settings.GEMINI_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="Gemini API key is not configured"
        )

    try:
        narrative = generate_sar_narrative(payload)

        return SARGenerationResponse(
            success=True,
            case_reference=payload.case_reference,
            report_type=payload.report_type,
            model_name=settings.GEMINI_MODEL,
            narrative=narrative,
        )

    except Exception:
        logger.exception("SAR narrative generation failed")

        raise HTTPException(
            status_code=502,
            detail="Unable to generate SAR narrative. Please try again."
        )
