from fastapi.testclient import TestClient
from app.main import app
from app.services.ask_generator import UNSUPPORTED_RESPONSE, validate_numeric_claims

client = TestClient(app)


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}


def test_moderation_allows_hinglish_praise_and_normal_criticism():
    samples = [
        "Bhai kya shot maara!",
        "Terrible bowling in this over, drop him!",
        "Kya bakwas fielding hai yaar aaj",
        "Worst captaincy decision",
    ]
    for text in samples:
        res = client.post("/moderate", json={"text": text, "languageHint": "hinglish"})
        assert res.status_code == 200
        body = res.json()
        assert body["approved"] is True, f"Should allow normal criticism/praise: {text}"
        assert body["model"]


def test_moderation_rejects_hinglish_and_obfuscated_abuse():
    abusive_samples = [
        "Tu chutiya hai madarchod",
        "chut1y@ bhosdike",
        "bhhhenchod go die",
        "fuck you loser",
    ]
    for text in abusive_samples:
        res = client.post("/moderate", json={"text": text, "languageHint": "hinglish"})
        assert res.status_code == 200
        body = res.json()
        assert body["approved"] is False, f"Should reject abuse: {text}"
        assert len(body["labels"]) >= 1


def test_commentary_uses_ball_facts_only():
    res = client.post(
        "/commentary",
        json={
            "matchId": "demo",
            "seq": 101,
            "innings": 1,
            "over": 14,
            "batterName": "V. Kohli",
            "bowlerName": "M. Starc",
            "runs": {"batter": 4, "extras": 0, "total": 4},
            "isWicket": False,
            "isLegalDelivery": True,
            "extras": {"type": "none", "runs": 0},
        },
    )
    assert res.status_code == 200
    commentary = res.json()["commentary"]
    assert "V. Kohli" in commentary
    assert "M. Starc" in commentary
    assert "Four" in commentary or "4" in commentary


def test_ask_grounded_and_refusal():
    res_ok = client.post(
        "/ask",
        json={
            "question": "Who is the top scorer?",
            "facts": {"topScorer": {"name": "Example Batter", "runs": 52}},
        },
    )
    assert res_ok.status_code == 200
    answer = res_ok.json()["answer"]
    assert "Example Batter" in answer
    assert "52" in answer

    res_empty = client.post(
        "/ask",
        json={"question": "Who will win the World Cup next year?", "facts": {}},
    )
    assert res_empty.status_code == 200
    assert res_empty.json()["answer"] == UNSUPPORTED_RESPONSE


def test_numeric_claim_validator():
    facts = {"topScorer": {"name": "Example Batter", "runs": 52}}
    assert validate_numeric_claims("Example Batter has 52 runs.", facts) is True
    assert validate_numeric_claims("Example Batter has 99 runs.", facts) is False


def test_langchain_lcel_chain_with_fake_model():
    import asyncio
    from langchain_core.language_models.fake_chat_models import FakeListChatModel
    from app.services.llm_client import run_langchain_chain
    from app.services.prompt_builder import ASK_PROMPT, get_ask_inputs

    fake_llm = FakeListChatModel(responses=["Example Batter leads with 52 runs."])
    inputs = get_ask_inputs(
        "Who is the top scorer?",
        {"topScorer": {"name": "Example Batter", "runs": 52}},
    )
    output = asyncio.run(run_langchain_chain(ASK_PROMPT, inputs, model_override=fake_llm))
    assert output == "Example Batter leads with 52 runs."


def test_hf_api_response_merging():
    from app.services.hinglish_moderator import _merge_hf_predictions, moderate_with_rules

    rules_ok = moderate_with_rules("Some borderline message", 0.70)
    merged = _merge_hf_predictions(
        [
            {"label": "profanity_vulgarity", "score": 0.91},
            {"label": "non_toxic", "score": 0.09},
        ],
        rules_ok,
        0.70,
        "darelphilip/hinglish-toxicity-roberta-api+rules",
    )
    assert merged.approved is False
    assert "hf_profanity_vulgarity" in merged.labels
    assert merged.model == "darelphilip/hinglish-toxicity-roberta-api+rules"
