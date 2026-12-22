from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class ModerationRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=1000)
    languageHint: Optional[str] = Field(default="hinglish")


class ModerationResponse(BaseModel):
    approved: bool
    labels: List[str] = Field(default_factory=list)
    scores: Dict[str, float] = Field(default_factory=dict)
    model: str
