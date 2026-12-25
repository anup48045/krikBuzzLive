import logging
import re
from typing import Any, Dict, List, Optional, Tuple
import httpx
from app.models.model_loader import get_settings, load_moderation_pipeline
from app.schemas.moderation import ModerationResponse
from app.utils.text_normalizer import normalize_hinglish_text

logger = logging.getLogger("krikbuzz.ai")

BENIGN_HF_LABELS = {"non_toxic", "non-toxic", "safe", "ok", "neutral", "clean", "label_0"}

# Category-tagged patterns for Hinglish & English toxicity/abuse.
# Normal cricket criticism ("terrible bowling", "kya bakwas shot", "useless captain")
# is intentionally NOT included here.
TOXICITY_RULES: List[Tuple[str, float, re.Pattern]] = [
    (
        "profanity_harassment",
        0.95,
        re.compile(
            r"\b(bhenchod|behenchod|bhosdike|bsdk|madarchod|chutiya|chutiye|harami|"
            r"gandu|randi|kamina|kamine|kutte|kutta|suar|laude|lode|bc|mc)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "english_abuse",
        0.93,
        re.compile(
            r"\b(motherfucker|fuck you|fucking idiot|asshole|bitch|bastard|slut|whore|cunt|retard)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "threat_violence",
        0.98,
        re.compile(
            r"\b(kill yourself|go die|i will kill|mar ja|tujhe maar dunga|jaan se maar|bomb them)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "hate_speech",
        0.96,
        re.compile(
            r"\b(terrorist|anti national|deshdrohi|subhuman|vermin)\b",
            re.IGNORECASE,
        ),
    ),
]


def moderate_with_rules(text: str, threshold: float) -> ModerationResponse:
    normalized = normalize_hinglish_text(text)
    labels: List[str] = []
    scores: Dict[str, float] = {}
    max_score = 0.02

    for label, weight, pattern in TOXICITY_RULES:
        if pattern.search(normalized):
            labels.append(label)
            scores[label] = weight
            if weight > max_score:
                max_score = weight

    if not scores:
        scores["toxicity"] = 0.02

    approved = max_score < threshold
    return ModerationResponse(
        approved=approved,
        labels=labels,
        scores=scores,
        model=f"{get_settings().moderation_model}-calibrated-rules",
    )


def call_hf_inference_api(text: str, timeout_seconds: float = 3.0) -> Optional[List[Dict[str, Any]]]:
    """
    Call the HuggingFace Inference API for text-classification without loading
    the model weights into local RAM.
    """
    settings = get_settings()
    headers: Dict[str, str] = {"Content-Type": "application/json"}
    if settings.hf_api_token:
        headers["Authorization"] = f"Bearer {settings.hf_api_token}"

    try:
        with httpx.Client(timeout=timeout_seconds) as client:
            resp = client.post(
                settings.hf_inference_url,
                headers=headers,
                json={"inputs": text[:512]},
            )
        if resp.status_code != 200:
            logger.warning(
                "[Moderation] HF Inference API returned HTTP %s (%s); using rules fallback",
                resp.status_code,
                resp.text[:120],
            )
            return None

        data = resp.json()
        if isinstance(data, list) and data:
            return data[0] if isinstance(data[0], list) else data
        return None
    except Exception as exc:
        logger.warning("[Moderation] HF Inference API error (%s); using rules fallback", exc)
        return None


def _merge_hf_predictions(
    flat: List[Dict[str, Any]],
    rules_result: ModerationResponse,
    threshold: float,
    model_tag: str,
) -> ModerationResponse:
    scores: Dict[str, float] = dict(rules_result.scores)
    labels: List[str] = list(rules_result.labels)
    toxic_score = 0.0

    for item in flat:
        lbl = str(item.get("label", "")).lower()
        sc = float(item.get("score", 0.0))
        scores[f"hf_{lbl}"] = round(sc, 4)
        if lbl not in BENIGN_HF_LABELS and sc >= threshold:
            if f"hf_{lbl}" not in labels:
                labels.append(f"hf_{lbl}")
            toxic_score = max(toxic_score, sc)

    hf_approved = toxic_score < threshold
    return ModerationResponse(
        approved=rules_result.approved and hf_approved,
        labels=labels,
        scores=scores,
        model=model_tag,
    )


def moderate_message(text: str, language_hint: str = "hinglish") -> ModerationResponse:
    """
    Moderate chat message using BOTH calibrated Hinglish rules and the HuggingFace
    toxicity model (via HF Inference API by default so zero model RAM is used).
    Falls back cleanly to rules if the HF API is unreachable.
    """
    settings = get_settings()
    rules_result = moderate_with_rules(text, settings.moderation_threshold)

    if settings.enable_hf_model:
        if settings.use_hf_api:
            api_predictions = call_hf_inference_api(text)
            if api_predictions:
                return _merge_hf_predictions(
                    api_predictions,
                    rules_result,
                    settings.moderation_threshold,
                    f"{settings.moderation_model}-api+rules",
                )
        else:
            hf_pipe = load_moderation_pipeline()
            if hf_pipe is not None:
                try:
                    outputs = hf_pipe(text[:512])
                    flat = outputs[0] if isinstance(outputs, list) and isinstance(outputs[0], list) else outputs
                    return _merge_hf_predictions(
                        flat,
                        rules_result,
                        settings.moderation_threshold,
                        f"{settings.moderation_model}+rules",
                    )
                except Exception as exc:
                    logger.warning("[Moderation] HF local pipeline error (%s); using rules only", exc)

    return rules_result
