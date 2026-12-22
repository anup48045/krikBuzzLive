import os
import sys
from pathlib import Path
from dotenv import load_dotenv
from fastapi import FastAPI

# Ensure ai-module/ is on sys.path when executed directly via `python app/main.py`
ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.api.health import router as health_router
from app.api.moderation import router as moderation_router
from app.api.commentary import router as commentary_router

load_dotenv(ROOT_DIR / ".env")

app = FastAPI(
    title="Krikbuzz Live AI Module",
    version="0.1.0",
    description="Hinglish chat moderation, asynchronous ball commentary, and grounded match Q&A.",
)

app.include_router(health_router)
app.include_router(moderation_router)
app.include_router(commentary_router)

if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("AI_PORT", "8000"))
    uvicorn.run("app.main:app", host="0.0.0.0", port=port, reload=True)
