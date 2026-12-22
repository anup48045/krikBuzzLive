from fastapi import APIRouter
from app.schemas.commentary import (
    AskRequest,
    AskResponse,
    CommentaryRequest,
    CommentaryResponse,
)
from app.services.ask_generator import answer_match_question
from app.services.commentary_generator import generate_ball_commentary

router = APIRouter()


@router.post("/commentary", response_model=CommentaryResponse)
async def create_commentary(request: CommentaryRequest):
    commentary = await generate_ball_commentary(request)
    return CommentaryResponse(commentary=commentary)


@router.post("/ask", response_model=AskResponse)
async def ask_match(request: AskRequest):
    answer = await answer_match_question(request.question, request.facts)
    return AskResponse(answer=answer)
