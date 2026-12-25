import logging
import os
from functools import lru_cache
from typing import Optional, Any

logger = logging.getLogger("krikbuzz.ai")


class Settings:
    def __init__(self) -> None:
        self.ai_port = int(os.getenv("AI_PORT", "8000"))
        self.llm_provider = os.getenv("LLM_PROVIDER", "deterministic").lower()
        self.llm_api_key = os.getenv("LLM_API_KEY", "")
        self.llm_model = os.getenv("LLM_MODEL", "gpt-4o-mini")
        self.moderation_model = os.getenv(
            "MODERATION_MODEL", "darelphilip/hinglish-toxicity-roberta"
        )
        raw_threshold = os.getenv("MODERATION_THRESHOLD", "0.70")
        try:
            self.moderation_threshold = float(raw_threshold)
        except ValueError:
            self.moderation_threshold = 0.70
        self.enable_hf_model = os.getenv("ENABLE_HF_MODEL", "false").lower() == "true"
        self.use_hf_api = os.getenv("USE_HF_API", "true").lower() == "true"
        self.hf_api_token = (
            os.getenv("HF_TOKEN") or os.getenv("HF_API_TOKEN") or ""
        ).strip()
        self.hf_inference_url = os.getenv(
            "HF_INFERENCE_URL",
            f"https://router.huggingface.co/hf-inference/models/{self.moderation_model}",
        ).strip()


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


@lru_cache(maxsize=1)
def load_moderation_pipeline() -> Optional[Any]:
    """
    Only load the local HuggingFace pipeline into RAM when ENABLE_HF_MODEL=true
    AND USE_HF_API=false. By default (USE_HF_API=true), inference runs via the
    HuggingFace Inference API with zero local model RAM usage.
    """
    settings = get_settings()
    if not settings.enable_hf_model or settings.use_hf_api:
        return None

    try:
        from transformers import pipeline  # type: ignore

        pipe = pipeline(
            "text-classification",
            model=settings.moderation_model,
            top_k=None,
        )
        logger.info("[ModelLoader] HF moderation model LOADED in RAM: %s", settings.moderation_model)
        return pipe
    except Exception as exc:
        logger.warning(
            "[ModelLoader] HF moderation model FAILED (%s): %s -> falling back to rules",
            settings.moderation_model,
            exc,
        )
        return None
