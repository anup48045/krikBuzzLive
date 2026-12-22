import re
from typing import Dict, List, Tuple
from app.models.model_loader import get_settings, load_moderation_pipeline
from app.schemas.moderation import ModerationResponse
from app.utils.text_normalizer import normalize_hinglish_text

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
    Moderate chat message for Hinglish/English toxicity and abuse.
    Uses HF model if enabled and loaded; otherwise uses calibrated Hinglish rules.
    """
    settings = get_settings()
    hf_pipe = load_moderation_pipeline()

    if hf_pipe is not None:
        try:
            outputs = hf_pipe(text[:512])
            flat = outputs[0] if isinstance(outputs, list) and isinstance(outputs[0], list) else outputs
            scores: Dict[str, float] = {}
            labels: List[str] = []
            toxic_score = 0.0

            for item in flat:
                lbl = str(item.get("label", "")).lower()
                sc = float(item.get("score", 0.0))
                scores[lbl] = round(sc, 4)
                if lbl in {"toxic", "hate", "abuse", "offensive", "label_1"} and sc >= settings.moderation_threshold:
                    labels.append(lbl)
                    toxic_score = max(toxic_score, sc)

            return ModerationResponse(
                approved=toxic_score < settings.moderation_threshold,
                labels=labels,
                scores=scores,
                model=settings.moderation_model,
            )
        except Exception:
            pass

    return moderate_with_rules(text, settings.moderation_threshold)
