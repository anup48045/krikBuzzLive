const env = require('../config/env');
const { AppError } = require('../utils/apiResponse');

/**
 * HTTP client for the Python FastAPI AI moderation service (/moderate).
 * Moderation rules and classification live exclusively in ai-module.
 */
async function moderateText(text) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);

  try {
    const response = await fetch(`${env.aiServiceUrl}/moderate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, languageHint: 'hinglish' }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new AppError(
        503,
        'MODERATION_UNAVAILABLE',
        'Chat moderation service returned an error.'
      );
    }

    const data = await response.json();
    if (typeof data?.approved !== 'boolean') {
      throw new AppError(
        503,
        'MODERATION_UNAVAILABLE',
        'Invalid response from moderation service.'
      );
    }

    return {
      approved: data.approved,
      labels: Array.isArray(data.labels) ? data.labels : [],
      scores: data.scores || {},
      model: data.model || 'ai-module',
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(
      503,
      'MODERATION_UNAVAILABLE',
      'Chat moderation service is currently unavailable.'
    );
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { moderateText };
