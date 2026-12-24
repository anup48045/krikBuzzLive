import json
import logging
import re
from typing import Any, Dict, Set
from app.services.llm_client import run_langchain_chain
from app.services.prompt_builder import ASK_PROMPT, get_ask_inputs

logger = logging.getLogger("krikbuzz.ai")

UNSUPPORTED_RESPONSE = (
    "The stored match data does not contain enough information to answer that question."
)

NUMBER_RE = re.compile(r"\b\d+(?:\.\d+)?\b")


def extract_numbers_from_facts(facts: Dict[str, Any]) -> Set[str]:
    raw = json.dumps(facts)
    return set(NUMBER_RE.findall(raw))


def validate_numeric_claims(answer: str, facts: Dict[str, Any]) -> bool:
    """
    Ensure any numbers in the LLM answer appear in the supplied facts
    (prevents hallucinated statistics).
    """
    allowed = extract_numbers_from_facts(facts)
    claimed = set(NUMBER_RE.findall(answer))
    return claimed.issubset(allowed)


def deterministic_ask_answer(facts: Dict[str, Any]) -> str:
    if not facts:
        return UNSUPPORTED_RESPONSE

    if "topScorer" in facts and isinstance(facts["topScorer"], dict):
        scorer = facts["topScorer"]
        name = scorer.get("name")
        runs = scorer.get("runs")
        if name is not None and runs is not None:
            return f"{name} is the top scorer with {runs} runs."

    if "topBowler" in facts and isinstance(facts["topBowler"], dict):
        bowler = facts["topBowler"]
        name = bowler.get("name")
        wickets = bowler.get("wickets")
        if name is not None and wickets is not None:
            unit = "wicket" if wickets == 1 else "wickets"
            return f"{name} leads the bowling with {wickets} {unit}."

    if "teamTotal" in facts and isinstance(facts["teamTotal"], dict):
        total = facts["teamTotal"]
        team = facts.get("battingTeam") or "The batting team"
        return (
            f"{team} is {total.get('runs', 0)}/{total.get('wickets', 0)} "
            f"in {total.get('overs', '0.0')} overs (run rate {total.get('runRate', 0)})."
        )

    if "wickets" in facts:
        w = facts["wickets"]
        overs = facts.get("overs", "0.0")
        verb = "wicket has" if w == 1 else "wickets have"
        return f"{w} {verb} fallen in {overs} overs."

    if "runRate" in facts:
        rr = facts["runRate"]
        overs = facts.get("overs", "0.0")
        return f"The current run rate is {rr} runs per over ({overs} overs)."

    if "currentOver" in facts:
        return f"The match is in over {facts['currentOver']} ({facts.get('overs', '0.0')} overs bowled)."

    if "latestBall" in facts and isinstance(facts["latestBall"], dict):
        b = facts["latestBall"]
        runs_total = (b.get("runs") or {}).get("total", 0)
        return (
            f"The latest delivery was bowled by {b.get('bowlerName', 'Bowler')} "
            f"to {b.get('batterName', 'Batter')} for {runs_total} runs."
        )

    return UNSUPPORTED_RESPONSE


async def answer_match_question(question: str, facts: Dict[str, Any]) -> str:
    if not facts:
        return UNSUPPORTED_RESPONSE

    # 1. Try pre-stored deterministic FAQ templates first (zero LLM usage)
    faq_answer = deterministic_ask_answer(facts)
    if faq_answer != UNSUPPORTED_RESPONSE:
        logger.info("[Ask] Answered via deterministic FAQ template (0 LLM tokens)")
        return faq_answer

    # 2. Fallback to LLM only for broader match-fact questions not covered by FAQ templates
    logger.info("[Ask] No direct FAQ match; invoking LLM fallback")
    inputs = get_ask_inputs(question, facts)
    llm_answer = await run_langchain_chain(ASK_PROMPT, inputs)
    if llm_answer and validate_numeric_claims(llm_answer, facts):
        return llm_answer

    return UNSUPPORTED_RESPONSE
