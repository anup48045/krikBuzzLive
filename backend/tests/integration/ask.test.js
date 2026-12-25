const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { recordDelivery } = require('../../src/services/ball.service');
const { startTestEnv, signupFan } = require('../helpers/testHarness');

describe('Integration: Ask the Match', () => {
  let envCtx;
  let fanToken;

  before(async () => {
    envCtx = await startTestEnv();
    const fan = await signupFan(envCtx.app, {
      name: 'Ask Fan',
      email: 'ask@test.local',
    });
    fanToken = fan.token;

    await recordDelivery('demo', {
      innings: 1,
      batterName: 'V. Kohli',
      bowlerName: 'M. Starc',
      runs: { batter: 6, extras: 0, total: 6 },
      extras: { type: 'none', runs: 0 },
    });
  });

  after(async () => {
    await envCtx.stop();
  });

  it('Answers supported match questions from DB facts and refuses unsupported ones', async () => {
    const topScorer = await request(envCtx.app)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ question: 'Who is the top scorer?' });
    assert.equal(topScorer.status, 200);
    assert.ok(topScorer.body.answer.includes('V. Kohli'));

    const playersOut = await request(envCtx.app)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ question: 'how many players are out' });
    assert.equal(playersOut.status, 200);
    assert.ok(!/does not contain enough information/i.test(playersOut.body.answer));

    const unsupported = await request(envCtx.app)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ question: 'Who will win the World Cup next year?' });
    assert.equal(unsupported.status, 200);
    assert.match(unsupported.body.answer, /does not contain enough information/i);
  });
});
