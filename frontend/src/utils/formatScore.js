import { formatOversFromBalls } from './formatOvers';

/**
 * Calculate authoritative-looking display score from a list of balls,
 * used as fallback or incremental merge when balls arrive via WebSocket.
 * Server-provided match.score / match.currentScore remains primary when present.
 * @param {Array} balls
 * @param {number|null} inningsFilter
 */
export function computeScoreFromBalls(balls = [], inningsFilter = null) {
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;

  for (const ball of balls) {
    if (inningsFilter !== null && ball.innings !== inningsFilter) continue;
    runs += ball?.runs?.total ?? 0;
    if (ball?.isWicket) wickets += 1;
    if (ball?.isLegalDelivery) legalBalls += 1;
  }

  const overs = formatOversFromBalls(legalBalls);
  const runRate = legalBalls > 0 ? Number((runs / (legalBalls / 6)).toFixed(2)) : 0;

  return {
    runs,
    wickets,
    legalBalls,
    overs,
    runRate,
  };
}

/**
 * Format run rate to 2 decimal places.
 * @param {number} runRate
 * @returns {string}
 */
export function formatRunRate(runRate) {
  if (!Number.isFinite(runRate)) return '0.00';
  return runRate.toFixed(2);
}

/**
 * Determine human-readable badge text and style metadata for a delivery.
 * Never relies on color alone: always includes explicit text label.
 * @param {object} ball
 */
export function getBallBadge(ball) {
  if (!ball) return { label: '-', srText: 'Unknown delivery', variant: 'neutral' };

  if (ball.isWicket) {
    return {
      label: 'W',
      srText: 'Wicket',
      variant: 'wicket',
    };
  }

  const extrasType = ball?.extras?.type;
  const totalRuns = ball?.runs?.total ?? 0;
  const batterRuns = ball?.runs?.batter ?? 0;

  if (extrasType === 'wide') {
    return {
      label: totalRuns > 1 ? `WD+${totalRuns - 1}` : 'WD',
      srText: `Wide, ${totalRuns} runs`,
      variant: 'extra',
    };
  }

  if (extrasType === 'no_ball') {
    return {
      label: batterRuns > 0 ? `NB+${batterRuns}` : 'NB',
      srText: `No ball, ${totalRuns} runs`,
      variant: 'extra',
    };
  }

  if (extrasType === 'bye' || extrasType === 'leg_bye') {
    const prefix = extrasType === 'bye' ? 'B' : 'LB';
    return {
      label: `${prefix}${totalRuns}`,
      srText: `${extrasType.replace('_', ' ')}, ${totalRuns} runs`,
      variant: 'extra',
    };
  }

  if (batterRuns === 6) {
    return { label: '6', srText: 'Six runs', variant: 'six' };
  }
  if (batterRuns === 4) {
    return { label: '4', srText: 'Four runs', variant: 'four' };
  }
  if (totalRuns === 0) {
    return { label: '0', srText: 'Dot ball', variant: 'dot' };
  }

  return {
    label: String(totalRuns),
    srText: `${totalRuns} ${totalRuns === 1 ? 'run' : 'runs'}`,
    variant: 'run',
  };
}
