import logging
import re
from typing import Dict, List, Tuple
from app.models.model_loader import get_settings, load_moderation_pipeline
from app.schemas.moderation import ModerationResponse
from app.utils.text_normalizer import normalize_hinglish_text

logger = logging.getLogger("krikbuzz.ai")

# Category-tagged patterns for Hinglish & English toxicity/abuse.
# Normal cricket criticism ("terrible bowling", "kya bakwas shot", "useless captain")
# is intentionally NOT included here.
TOXICITY_RULES: List[Tuple[str, float, re.Pattern]] = [
    (
        "profanity_harassment",
        0.95,
        re.compile(
            r"\b(bhenchod|behenchod|bhosdike|bhosadike|bsdk|madarchod|chutiya|chutiye|harami|"
            r"gandu|randi|kamina|kamine|kutte|kutta|suar|laude|lode|bc|mc)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "english_abuse",
        0.93,
        re.compile(
            r"\b(motherfucker|fuck you|fucking idiot|asshole|bitch|bastard|slut|whore|cunt|retard|bullshit|idiot)\b",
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


def moderate_message(text: str, language_hint: str = "hinglish") -> ModerationResponse:
    """
    Moderate chat message using BOTH calibrated Hinglish rules and the HuggingFace
    toxicity classifier (when enabled/loaded). Rejects if either flags toxicity,
    and falls back cleanly to rules if the HF pipeline is unavailable.
    """
    settings = get_settings()
    rules_result = moderate_with_rules(text, settings.moderation_threshold)
    hf_pipe = load_moderation_pipeline()

    if hf_pipe is not None:
        try:
            outputs = hf_pipe(text[:512])
            flat = outputs[0] if isinstance(outputs, list) and isinstance(outputs[0], list) else outputs
            scores: Dict[str, float] = dict(rules_result.scores)
            labels: List[str] = list(rules_result.labels)
            toxic_score = 0.0

            BENIGN_HF_LABELS = {"non_toxic", "non-toxic", "safe", "ok", "neutral", "clean", "label_0"}
            for item in flat:
                lbl = str(item.get("label", "")).lower()
                sc = float(item.get("score", 0.0))
                scores[f"hf_{lbl}"] = round(sc, 4)
                if lbl not in BENIGN_HF_LABELS and sc >= settings.moderation_threshold:
                    if f"hf_{lbl}" not in labels:
                        labels.append(f"hf_{lbl}")
                    toxic_score = max(toxic_score, sc)

            hf_approved = toxic_score < settings.moderation_threshold
            return ModerationResponse(
                approved=rules_result.approved and hf_approved,
                labels=labels,
                scores=scores,
                model=f"{settings.moderation_model}+rules",
            )
        except Exception as exc:
            logger.warning("[Moderation] HF pipeline inference error (%s); using rules only", exc)

    return rules_result
