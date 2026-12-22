import json
from app.schemas.commentary import CommentaryRequest


def build_commentary_prompt(ball: CommentaryRequest) -> str:
    facts = {
        "over": ball.over + 1,
        "batterName": ball.batterName,
        "bowlerName": ball.bowlerName,
        "runs": ball.runs.model_dump(),
        "extras": ball.extras.model_dump(),
        "isWicket": ball.isWicket,
        "wicketType": ball.wicketType,
        "isLegalDelivery": ball.isLegalDelivery,
    }
    return (
        "Write exactly ONE concise cricket commentary sentence (max 18 words) using ONLY the JSON facts below. "
        "Do not invent emotions, match history, or statistics not present in the facts.\n"
        f"Facts: {json.dumps(facts)}"
    )


def build_ask_prompt(question: str, facts: dict) -> str:
    return (
        "Answer the user's cricket question using ONLY the supplied JSON facts. "
        "If the facts do not contain enough information, reply exactly: "
        "'The stored match data does not contain enough information to answer that question.' "
        "Do not invent any numbers or statistics.\n"
        f"Question: {question}\n"
        f"Facts: {json.dumps(facts)}"
    )
