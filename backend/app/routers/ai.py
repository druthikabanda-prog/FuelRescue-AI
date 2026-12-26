"""Rule-based AI classification endpoints (structured for future ML swap-in)."""

from __future__ import annotations

from fastapi import APIRouter

from app.ai_engine import active_classifier
from app.schemas import AIClassifyRequest, AIClassifyResponse

router = APIRouter(prefix="/api/ai", tags=["AI Classification (Rule-Based)"])


@router.post("/classify", response_model=AIClassifyResponse)
def classify_request(payload: AIClassifyRequest) -> AIClassifyResponse:
    result = active_classifier.classify(
        description=payload.description,
        selected_category=payload.selected_category,
        vehicle_type=payload.vehicle_type,
        location_label=payload.location_label,
        comm_scenario=payload.comm_scenario,
    )
    return AIClassifyResponse(**result)


@router.get("/info")
def classifier_info() -> dict[str, object]:
    return {
        "classification_source": active_classifier.source_id,
        "display_label": active_classifier.display_label,
        "is_trained_ml_model": False,
        "note": (
            "This prototype uses deterministic keyword and context rules with human-in-the-loop "
            "review. It does NOT claim a trained ML model or validation accuracy. Implement "
            "BaseRequestClassifier in backend/app/ai_engine.py to plug in a future trained model."
        ),
        "supported_categories": [
            "fuel_delivery",
            "flat_tyre",
            "battery_jump",
            "engine_issue",
            "towing",
            "lockout",
            "medical_escalate",
            "other",
        ],
    }
