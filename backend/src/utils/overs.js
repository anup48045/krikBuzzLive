/**
 * Authoritative overs and score calculation rules.
 * Wides and no-balls do NOT increment legalBalls.
 */

function isLegalExtrasType(extrasType) {
  return extrasType !== 'wide' && extrasType !== 'no_ball';
}

function formatOvers(legalBalls) {
  const safe = Number.isFinite(legalBalls) && legalBalls >= 0 ? Math.floor(legalBalls) : 0;
  return `${Math.floor(safe / 6)}.${safe % 6}`;
}

function calculateRunRate(totalRuns, legalBalls) {
  if (!Number.isFinite(legalBalls) || legalBalls <= 0) return 0;
  return Number((totalRuns / (legalBalls / 6)).toFixed(2));
}

function computeScoreSnapshot(balls = []) {
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;

  for (const ball of balls) {
    runs += ball?.runs?.total ?? 0;
    if (ball?.isWicket) wickets += 1;
    if (ball?.isLegalDelivery) legalBalls += 1;
  }

  return {
    runs,
    wickets,
    legalBalls,
    overs: formatOvers(legalBalls),
    runRate: calculateRunRate(runs, legalBalls),
  };
}

module.exports = {
  isLegalExtrasType,
  formatOvers,
  calculateRunRate,
  computeScoreSnapshot,
};
