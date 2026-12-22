const env = require('../config/env');

// Built-in fallback toxicity/abuse patterns (supports English + Romanized Hinglish).
// Normal cricket criticism ("bad bowling", "kya bakwas shot", "dropped catch") is ALLOWED.
const ABUSIVE_PATTERNS = [
  /\b(bhenchod|bhosdike|madarchod|chutiya|harami|randi|gandu|kamina|kutte|suar)\b/i,
  /\b(fuck\s+you|motherfucker|asshole|bitch|bastard|slut|whore|cunt)\b/i,
  /\b(kill\s+yourself|go\s+die|mar\s+ja|tujhe\s+maar\s+dunga|bomb\s+them)\b/i,
  /\b(mc|bc)\b/i,
];

function localHinglishModerate(text) {
  const normalized = String(text || '').trim();
  const matched = [];

  for (const pattern of ABUSIVE_PATTERNS) {
    if (pattern.test(normalized)) {
      matched.push('toxicity_abuse');
      break;
    }
  }

  return {
    approved: matched.length === 0,
    labels: matched,
    scores: matched.length > 0 ? { toxicity: 0.95 } : { toxicity: 0.02 },
    model: 'builtin-hinglish-guard',
  };
}

/**
 * Moderate chat text via external FastAPI AI service, falling back cleanly if unavailable.
 */
async function moderateText(text) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);

  try {
    const response = await fetch(`${env.aiServiceUrl}/moderate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, languageHint: 'hinglish' }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return localHinglishModerate(text);
    }

    const data = await response.json();
    if (typeof data?.approved === 'boolean') {
      return {
        approved: data.approved,
        labels: Array.isArray(data.labels) ? data.labels : [],
        scores: data.scores || {},
        model: data.model || 'ai-service-moderator',
      };
    }

    return localHinglishModerate(text);
  } catch {
    return localHinglishModerate(text);
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { moderateText, localHinglishModerate };
