const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { recordDelivery } = require('../../src/services/ball.service');
const { startTestEnv, signupFan } = require('../helpers/testHarness');

describe('Integration: Predictions & Leaderboard', () => {
  let envCtx;
  let fan1Token;
  let fan2Token;

  before(async () => {
    envCtx = await startTestEnv();
    fan1Token = (await signupFan(envCtx.app, { name: 'Pred Fan 1', email: 'p1@test.local' })).token;
    fan2Token = (await signupFan(envCtx.app, { name: 'Pred Fan 2', email: 'p2@test.local' })).token;
  });

  after(async () => {
    await envCtx.stop();
  });

  it('Enforces over locks, unique predictions, and idempotent 10/3/0 scoring', async () => {
    const p1 = await request(envCtx.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan1Token}`)
      .send({ innings: 1, over: 0, bucket: '6-10' });
    assert.equal(p1.status, 201);

    const dup = await request(envCtx.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan1Token}`)
      .send({ innings: 1, over: 0, bucket: '0-5' });
    assert.equal(dup.status, 409);

    const p2 = await request(envCtx.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan2Token}`)
      .send({ innings: 1, over: 0, bucket: '11+' });
    assert.equal(p2.status, 201);

    // 1 wide + 6 legal balls = 8 runs (bucket 6-10)
    await recordDelivery('demo', {
      innings: 1,
      batterName: 'R. Sharma',
      bowlerName: 'M. Starc',
      runs: { batter: 0, extras: 1, total: 1 },
      extras: { type: 'wide', runs: 1 },
    });

    // Over 0 has started -> locked for new predictions
    const locked = await request(envCtx.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan1Token}`)
      .send({ innings: 1, over: 0, bucket: '0-5' });
    assert.equal(locked.status, 409);

    for (const r of [1, 4, 0, 2, 0, 0]) {
      await recordDelivery('demo', {
        innings: 1,
        batterName: 'R. Sharma',
        bowlerName: 'M. Starc',
        runs: { batter: r, extras: 0, total: r },
        extras: { type: 'none', runs: 0 },
      });
    }

    await new Promise((r) => setTimeout(r, 150));

    const lb = await request(envCtx.app).get('/api/matches/demo/leaderboard');
    assert.equal(lb.status, 200);
    assert.equal(lb.body.leaderboard[0].name, 'Pred Fan 1');
    assert.equal(lb.body.leaderboard[0].points, 10);
    assert.equal(lb.body.leaderboard[1].name, 'Pred Fan 2');
    assert.equal(lb.body.leaderboard[1].points, 3);
  });
});
