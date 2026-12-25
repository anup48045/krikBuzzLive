const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const WebSocket = require('ws');
const { startTestEnv, signupFan, loginUser } = require('../helpers/testHarness');

describe('E2E: Complete Krikbuzz Live MVP Journey', () => {
  let envCtx;

  before(async () => {
    envCtx = await startTestEnv();
  });

  after(async () => {
    await envCtx.stop();
  });

  it('Runs full fan + admin match flow end-to-end', async () => {
    // 1. Fan signs up & Admin logs in
    const fan = await signupFan(envCtx.app, {
      name: 'E2E Fan',
      email: 'e2efan@test.local',
    });
    assert.ok(fan.token);
    assert.equal(fan.user.role, 'fan');

    const admin = await loginUser(envCtx.app, {
      email: 'admin@test.local',
      password: 'AdminPass123!',
    });
    assert.equal(admin.user.role, 'admin');

    // 2. Fan connects to live WebSocket and predicts Over 0
    const receivedSeqs = [];
    const ws = new WebSocket(`ws://localhost:${envCtx.port}/ws?matchId=demo&since=0`);
    await new Promise((resolve, reject) => {
      ws.on('open', resolve);
      ws.on('error', reject);
    });
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'ball') receivedSeqs.push(msg.seq);
    });

    const pred = await request(envCtx.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ innings: 1, over: 0, bucket: '6-10' });
    assert.equal(pred.status, 201);

    // 3. Admin triggers simulator deliveries via protected endpoint
    for (let i = 0; i < 6; i += 1) {
      const stepRes = await request(envCtx.app)
        .post('/api/matches/demo/simulate')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ action: 'step' });
      assert.equal(stepRes.status, 200);
    }

    await new Promise((r) => setTimeout(r, 200));
    assert.ok(receivedSeqs.length >= 6);

    // 4. Fan checks leaderboard, posts moderated chat, and asks the match
    const lb = await request(envCtx.app).get('/api/matches/demo/leaderboard');
    assert.equal(lb.status, 200);

    const chatOk = await request(envCtx.app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ text: 'Great start to the match!' });
    assert.equal(chatOk.status, 201);

    const chatBad = await request(envCtx.app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ text: 'Tu chutiya hai' });
    assert.equal(chatBad.status, 422);

    const askOk = await request(envCtx.app)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ question: 'Who is the top scorer?' });
    assert.equal(askOk.status, 200);
    assert.ok(askOk.body.answer.length > 0);

    ws.close();
  });
});
