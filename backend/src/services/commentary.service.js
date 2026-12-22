const env = require('../config/env');

function buildFactGroundedCommentary(ball) {
  const bowler = ball.bowlerName || 'The bowler';
  const batter = ball.batterName || 'the batter';
  const totalRuns = ball?.runs?.total ?? 0;
  const batterRuns = ball?.runs?.batter ?? 0;
  const extrasType = ball?.extras?.type || 'none';

  if (ball.isWicket) {
    const mode = ball.wicketType ? ` (${ball.wicketType})` : '';
    return `Wicket! ${bowler} dismisses ${batter}${mode}.`;
  }
  if (extrasType === 'wide') {
    return `Wide ball from ${bowler}, ${totalRuns} extra ${totalRuns === 1 ? 'run' : 'runs'} added.`;
  }
  if (extrasType === 'no_ball') {
    return `No-ball by ${bowler}; ${totalRuns} total ${totalRuns === 1 ? 'run' : 'runs'} scored.`;
  }
  if (extrasType === 'bye' || extrasType === 'leg_bye') {
    return `${totalRuns} ${extrasType.replace('_', ' ')} ${totalRuns === 1 ? 'run' : 'runs'} off ${bowler}'s delivery.`;
  }
  if (batterRuns === 6) {
    return `Six! ${batter} clears the rope off ${bowler}.`;
  }
  if (batterRuns === 4) {
    return `Four! ${batter} finds the boundary against ${bowler}.`;
  }
  if (totalRuns === 0) {
    return `Dot ball — ${bowler} keeps ${batter} quiet.`;
  }
  return `${batter} takes ${totalRuns} ${totalRuns === 1 ? 'run' : 'runs'} off ${bowler}.`;
}

async function generateCommentary(ballDoc, matchKey) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);

  try {
    const response = await fetch(`${env.aiServiceUrl}/commentary`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        matchId: matchKey,
        seq: ballDoc.seq,
        innings: ballDoc.innings,
        over: ballDoc.over,
        batterName: ballDoc.batterName,
        bowlerName: ballDoc.bowlerName,
        runs: ballDoc.runs,
        isWicket: ballDoc.isWicket,
        isLegalDelivery: ballDoc.isLegalDelivery,
        extras: ballDoc.extras,
      }),
      signal: controller.signal,
    });

    if (response.ok) {
      const data = await response.json();
      if (typeof data?.commentary === 'string' && data.commentary.trim()) {
        return data.commentary.trim();
      }
    }
  } catch {
    // Fall back to deterministic fact-grounded commentary
  } finally {
    clearTimeout(timeout);
  }

  return buildFactGroundedCommentary(ballDoc);
}

module.exports = { generateCommentary, buildFactGroundedCommentary };
