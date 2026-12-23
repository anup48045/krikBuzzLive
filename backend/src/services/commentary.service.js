const env = require('../config/env');

/**
 * HTTP client for the Python FastAPI AI commentary service (/commentary).
 * Commentary generation lives exclusively in ai-module.
 * Returns null if the AI service is unavailable so live score delivery is never blocked.
 */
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
        wicketType: ballDoc.wicketType || null,
      }),
      signal: controller.signal,
    });

    if (!response.ok) return null;
    const data = await response.json();
    if (typeof data?.commentary === 'string' && data.commentary.trim()) {
      return data.commentary.trim();
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { generateCommentary };
