const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { moderateText } = require('../../src/services/moderation.client');

describe('Unit: Moderation Client', () => {
  it('Forwards moderation payload to AI service and handles unavailable service', async () => {
    const originalFetch = global.fetch;
    try {
      global.fetch = async () =>
        new Response(
          JSON.stringify({
            approved: false,
            labels: ['profanity_vulgarity'],
            scores: { hf_profanity_vulgarity: 0.94 },
            model: 'darelphilip/hinglish-toxicity-roberta-api+rules',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );

      const res = await moderateText('abusive text');
      assert.equal(res.approved, false);
      assert.deepEqual(res.labels, ['profanity_vulgarity']);

      global.fetch = async () => {
        throw new Error('ECONNREFUSED');
      };
      await assert.rejects(
        () => moderateText('hello'),
        (err) => err.status === 503 && err.code === 'MODERATION_UNAVAILABLE'
      );
    } finally {
      global.fetch = originalFetch;
    }
  });
});
