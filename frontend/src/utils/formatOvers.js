/**
 * Format legal ball count into standard cricket overs notation (e.g. 14 -> "2.2").
 * @param {number} legalBalls
 * @returns {string}
 */
export function formatOversFromBalls(legalBalls) {
  const safeBalls = Number.isFinite(legalBalls) && legalBalls >= 0 ? Math.floor(legalBalls) : 0;
  const completedOvers = Math.floor(safeBalls / 6);
  const ballsInCurrentOver = safeBalls % 6;
  return `${completedOvers}.${ballsInCurrentOver}`;
}

/**
 * Format zero-based over index for human display (0 -> Over 1).
 * @param {number} overIndex
 * @returns {number}
 */
export function formatOverNumber(overIndex) {
  if (!Number.isFinite(overIndex) || overIndex < 0) return 1;
  return Math.floor(overIndex) + 1;
}

/**
 * Format a ball's over.ball label (e.g. over 14, ballInOver 3 -> "15.3").
 * @param {object} ball
 * @returns {string}
 */
export function formatBallLabel(ball) {
  const overNum = formatOverNumber(ball?.over ?? 0);
  const ballNum = Number.isFinite(ball?.ballInOver) ? ball.ballInOver : 0;
  return `${overNum}.${ballNum}`;
}

/**
 * Return only the latest continuous run of balls for a given innings.
 * Prevents merging balls from earlier demo loops if historical balls are present.
 * @param {Array} balls
 * @param {number} innings
 * @returns {Array}
 */
export function getLatestInningsBalls(balls = [], innings = 1) {
  const filtered = balls.filter((b) => (b.innings ?? 1) === innings);
  if (filtered.length <= 1) return filtered;

  let startIndex = 0;
  for (let i = 1; i < filtered.length; i += 1) {
    if ((filtered[i].over ?? 0) < (filtered[i - 1].over ?? 0)) {
      startIndex = i;
    }
  }
  return filtered.slice(startIndex);
}
