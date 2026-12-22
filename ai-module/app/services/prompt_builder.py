import json
from typing import Any, Dict
from langchain_core.prompts import ChatPromptTemplate
from app.schemas.commentary import CommentaryRequest

COMMENTARY_PROMPT = ChatPromptTemplate.from_messages(
    [
        (
            "system",
            "You are a concise live cricket commentator. Write exactly ONE commentary "
            "sentence (max 18 words) using ONLY the supplied JSON delivery facts. "
            "Do not invent player emotions, match history, or statistics.",
        ),
        ("human", "Delivery facts:\n{facts_json}"),
    ]
)

ASK_PROMPT = ChatPromptTemplate.from_messages(
    [
        (
            "system",
            "You answer cricket match questions using ONLY the supplied JSON facts. "
            "If the facts do not contain enough information, reply exactly: "
            "'The stored match data does not contain enough information to answer that question.' "
            "Never invent numbers or statistics.",
        ),
        ("human", "Question: {question}\n\nMatch facts:\n{facts_json}"),
    ]
)


def get_commentary_inputs(ball: CommentaryRequest) -> Dict[str, str]:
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
    return {"facts_json": json.dumps(facts)}


def get_ask_inputs(question: str, facts: Dict[str, Any]) -> Dict[str, str]:
    return {
        "question": question,
        "facts_json": json.dumps(facts),
    }
