from typing import Optional
import httpx
from app.models.model_loader import get_settings


async def call_llm(prompt: str, timeout_seconds: float = 2.5) -> Optional[str]:
    """
    Call configured LLM provider if a real API key is present.
    Returns None when unconfigured or on timeout/error so callers can use
    deterministic fact-grounded templates without delaying the caller.
    """
    settings = get_settings()
    api_key = (settings.llm_api_key or "").strip()
    if not api_key or api_key in {"replace-me", "your-api-key"}:
        return None

    provider = settings.llm_provider
    if provider == "openai":
        try:
            async with httpx.AsyncClient(timeout=timeout_seconds) as client:
                resp = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={
                        "Authorization": f"Bearer {api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": settings.llm_model,
                        "messages": [{"role": "user", "content": prompt}],
                        "temperature": 0.2,
                        "max_tokens": 80,
                    },
                )
                if resp.status_code == 200:
                    data = resp.json()
                    content = data["choices"][0]["message"]["content"]
                    return content.strip() if content else None
        except Exception:
            return None

    return None
