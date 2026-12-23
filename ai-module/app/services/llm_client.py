import asyncio
from typing import Any, Dict, Optional
from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from app.models.model_loader import get_settings


def get_chat_model(timeout_seconds: float = 2.5) -> Optional[BaseChatModel]:
    """
    Instantiate a LangChain chat model for the configured LLM_PROVIDER
    ('openai' or 'gemini'). Returns None when unconfigured or set to 'deterministic'.
    """
    settings = get_settings()
    api_key = (settings.llm_api_key or "").strip()
    if not api_key or api_key in {"replace-me", "your-api-key"}:
        return None

    provider = (settings.llm_provider or "deterministic").lower()

    if provider == "openai":
        from langchain_openai import ChatOpenAI

        return ChatOpenAI(
            model=settings.llm_model or "gpt-4o-mini",
            api_key=api_key,
            temperature=0.2,
            max_tokens=80,
            timeout=timeout_seconds,
            max_retries=0,
        )

    if provider in {"gemini", "google", "google_genai"}:
        from langchain_google_genai import ChatGoogleGenerativeAI

        return ChatGoogleGenerativeAI(
            model=settings.llm_model or "gemini-2.0-flash",
            google_api_key=api_key,
            temperature=0.2,
            max_output_tokens=80,
            timeout=timeout_seconds,
            max_retries=0,
        )

    if provider == "groq":
        from langchain_openai import ChatOpenAI

        return ChatOpenAI(
            model=settings.llm_model or "llama-3.1-8b-instant",
            api_key=api_key,
            base_url="https://api.groq.com/openai/v1",
            temperature=0.2,
            max_tokens=80,
            timeout=timeout_seconds,
            max_retries=0,
        )

    if provider == "openrouter":
        from langchain_openai import ChatOpenAI

        return ChatOpenAI(
            model=settings.llm_model or "openai/gpt-4o-mini",
            api_key=api_key,
            base_url="https://openrouter.ai/api/v1",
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

    chain = prompt | model | StrOutputParser()
    try:
        result = await asyncio.wait_for(
            chain.ainvoke(inputs),
            timeout=timeout_seconds,
        )
        cleaned = (result or "").strip()
        return cleaned if cleaned else None
    except Exception:
        return None
