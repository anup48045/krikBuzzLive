from typing import Any, Dict, Optional
from pydantic import BaseModel, Field


class RunsSchema(BaseModel):
    batter: int = 0
    extras: int = 0
    total: int = 0


class ExtrasSchema(BaseModel):
    type: str = "none"
    runs: int = 0


class CommentaryRequest(BaseModel):
    matchId: str
    seq: int
    innings: int = 1
    over: int = 0
    batterName: str = "Batter"
    bowlerName: str = "Bowler"
    runs: RunsSchema = Field(default_factory=RunsSchema)
    isWicket: bool = False
    isLegalDelivery: bool = True
    extras: ExtrasSchema = Field(default_factory=ExtrasSchema)
    wicketType: Optional[str] = None


class CommentaryResponse(BaseModel):
    commentary: str


class AskRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=500)
    facts: Dict[str, Any] = Field(default_factory=dict)


class AskResponse(BaseModel):
    answer: str
