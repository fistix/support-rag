from __future__ import annotations

from ..models import ClassifyResponse
from ..rag.llm import build_prompt, get_classifier_model, parse_json_response
from ..utils.sanitize import sanitize_text


def classify_message(message: str) -> ClassifyResponse:
    clean = sanitize_text(message)
    system_text = (
        "You are a message classifier for a support chatbot. "
        "Classify the user's intent into one of: faq, product, other."
    )
    user_text = (
        f"Message: {clean}\n\n"
        "Return JSON only with:\n"
        "- label: one of faq|product|other\n"
        "- confidence: number between 0 and 1\n"
        "- reason: short explanation\n"
        "Format: {{ \"label\": \"faq|product|other\", \"confidence\": 0.0, \"reason\": \"...\" }}\n"
    )

    prompt = build_prompt(system_text, user_text)
    model = get_classifier_model()
    response = model.invoke(prompt.format_messages())
    raw_text = response.content if hasattr(response, "content") else str(response)

    parsed = parse_json_response(raw_text) or {}
    label = str(parsed.get("label") or "other").lower()
    if label not in ("faq", "product", "other"):
        label = "other"
    try:
        confidence = float(parsed.get("confidence") or 0.0)
    except Exception:
        confidence = 0.0
    reason = parsed.get("reason")

    return ClassifyResponse(label=label, confidence=confidence, reason=reason)
