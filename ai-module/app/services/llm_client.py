import asyncio
import logging
import os
from typing import Any, Dict, Optional
from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from app.models.model_loader import get_settings

logger = logging.getLogger("krikbuzz.ai")


def get_chat_model(timeout_seconds: float = 2.5) -> Optional[BaseChatModel]:
    """
    Instantiate a LangChain chat model for the configured LLM_PROVIDER
    ('openai', 'gemini', 'groq', 'openrouter', or 'bazaarlink').
    Returns None when unconfigured or set to 'deterministic'.
    """
    settings = get_settings()
    api_key = (settings.llm_api_key or "").strip()
    if not api_key or api_key in {"replace-me", "your-api-key"}:
        return None

    provider = (settings.llm_provider or "deterministic").lower()

    
    if provider == "bazaarlink":
        from langchain_openai import ChatOpenAI

        return ChatOpenAI(
            model=settings.llm_model or "qwen3.7-flash",
            api_key=api_key,
            base_url=os.getenv("LLM_BASE_URL", "https://api.bazaarlink.ai/v1"),
            temperature=0.2,
            max_tokens=80,
            timeout=timeout_seconds,
            max_retries=0,
        )

    return None


async def run_langchain_chain(
    prompt: ChatPromptTemplate,
    inputs: Dict[str, Any],
    timeout_seconds: float = 2.5,
    model_override: Optional[BaseChatModel] = None,
) -> Optional[str]:
    """
    Execute a LangChain LCEL chain (prompt | model | StrOutputParser) with a strict timeout.
    Returns None when unconfigured or on timeout/error so callers fall back cleanly.
    """
    model = model_override if model_override is not None else get_chat_model(timeout_seconds)
    if model is None:
        return None

    settings = get_settings()
    chain = prompt | model | StrOutputParser()
    try:
        result = await asyncio.wait_for(
            chain.ainvoke(inputs),
            timeout=timeout_seconds,
        )
        cleaned = (result or "").strip()
        if cleaned:
            logger.info(
                "[LLM] Response generated via provider=%s model=%s",
                settings.llm_provider,
                settings.llm_model,
            )
            return cleaned
        logger.warning(
            "[LLM] Empty response from provider=%s model=%s; using deterministic fallback",
            settings.llm_provider,
            settings.llm_model,
        )
        return None
    except Exception as exc:
        logger.warning(
            "[LLM] provider=%s model=%s failed (%s: %s); using deterministic fallback",
            settings.llm_provider,
            settings.llm_model,
            type(exc).__name__,
            exc,
        )
        return None
