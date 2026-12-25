from contextlib import asynccontextmanager
import logging
import os
import sys
from pathlib import Path
from dotenv import load_dotenv
from fastapi import FastAPI

# Ensure ai-module/ is on sys.path when executed directly via `python app/main.py`
ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

load_dotenv(ROOT_DIR / ".env")

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger("krikbuzz.ai")

from app.api.health import router as health_router
from app.api.moderation import router as moderation_router
from app.api.commentary import router as commentary_router
from app.models.model_loader import get_settings, load_moderation_pipeline
from app.services.llm_client import get_chat_model


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    logger.info("[ModelLoader] Moderation Rules: READY (calibrated Hinglish + English rules)")

    if settings.enable_hf_model:
        if settings.use_hf_api:
            token_state = "configured" if settings.hf_api_token else "missing HF_TOKEN"
            logger.info(
                "[ModelLoader] HF moderation: API mode (%s, token=%s, 0 MB local RAM)",
                settings.hf_inference_url,
                token_state,
            )
        else:
            load_moderation_pipeline()
    else:
        logger.info("[ModelLoader] HF moderation model: DISABLED (ENABLE_HF_MODEL=false)")

    chat_model = get_chat_model()
    if chat_model is not None:
        logger.info(
            "[ModelLoader] LLM model READY: provider=%s model=%s",
            settings.llm_provider,
            settings.llm_model,
        )
    else:
        logger.info(
            "[ModelLoader] LLM model: DETERMINISTIC FALLBACK (provider=%s)",
            settings.llm_provider,
        )
    yield


app = FastAPI(
    title="Krikbuzz Live AI Module",
    version="0.1.0",
    description="Hinglish chat moderation, asynchronous ball commentary, and grounded match Q&A.",
    lifespan=lifespan,
)

app.include_router(health_router)
app.include_router(moderation_router)
app.include_router(commentary_router)

if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("AI_PORT", "8000"))
    uvicorn.run("app.main:app", host="0.0.0.0", port=port, reload=True)
