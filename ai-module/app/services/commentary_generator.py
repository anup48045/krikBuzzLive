from app.schemas.commentary import CommentaryRequest


def deterministic_commentary(ball: CommentaryRequest) -> str:
    bowler = ball.bowlerName or "The bowler"
    batter = ball.batterName or "the batter"
    total_runs = ball.runs.total
    batter_runs = ball.runs.batter
    extras_type = ball.extras.type

    if ball.isWicket:
        mode = f" ({ball.wicketType})" if ball.wicketType else ""
        return f"Wicket! {bowler} dismisses {batter}{mode}."
    if extras_type == "wide":
        unit = "run" if total_runs == 1 else "runs"
        return f"Wide ball from {bowler}, {total_runs} extra {unit} added."
    if extras_type == "no_ball":
        unit = "run" if total_runs == 1 else "runs"
        return f"No-ball by {bowler}; {total_runs} total {unit} scored."
    if extras_type in {"bye", "leg_bye"}:
        label = extras_type.replace("_", " ")
        unit = "run" if total_runs == 1 else "runs"
        return f"{total_runs} {label} {unit} off {bowler}'s delivery."
    if batter_runs == 6:
        return f"Six! {batter} clears the boundary off {bowler}."
    if batter_runs == 4:
        return f"Four! {batter} drives {bowler} to the boundary."
    if total_runs == 0:
        return f"Dot ball — {bowler} keeps {batter} scoreless."
    unit = "run" if total_runs == 1 else "runs"
    return f"{batter} scores {total_runs} {unit} off {bowler}."


async def generate_ball_commentary(ball: CommentaryRequest) -> str:
    # Deterministic fact-grounded commentary (LLM is reserved for Ask the Match fallback only)
    return deterministic_commentary(ball)
