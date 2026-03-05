from __future__ import annotations

from fastapi import APIRouter, Depends

from ..models import ClassifyRequest, ClassifyResponse
from ..security import verify_internal_token
from ..services.classifier_service import classify_message


router = APIRouter()


@router.post("/v1/rag/classify")
def classify(request: ClassifyRequest, _: str = Depends(verify_internal_token)) -> ClassifyResponse:
    return classify_message(request.message)
