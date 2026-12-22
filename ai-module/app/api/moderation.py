from fastapi import APIRouter
from app.schemas.moderation import ModerationRequest, ModerationResponse
from app.services.hinglish_moderator import moderate_message

router = APIRouter()


@router.post("/moderate", response_model=ModerationResponse)
async def moderate(request: ModerationRequest):
    return moderate_message(request.text, request.languageHint or "hinglish")
