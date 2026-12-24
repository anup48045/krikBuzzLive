const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const request = require('supertest');
const WebSocket = require('ws');
const bcrypt = require('bcryptjs');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { connectDB, disconnectDB } = require('../src/config/db');
const app = require('../src/app');
const { attachWebSocketServer } = require('../src/websocket/wsServer');
const demoSimulator = require('../src/simulator/demoSimulator');
const { recordDelivery } = require('../src/services/ball.service');
const User = require('../src/models/User');
const ChatMessage = require('../src/models/ChatMessage');
const { chatRateLimiter } = require('../src/middleware/rateLimit');

let mongoServer;
let httpServer;
let port;
let fanToken;
let fan2Token;
let adminToken;
let originalFetch;

function mockAIServiceFetch() {
  originalFetch = global.fetch;
  global.fetch = async (url, options = {}) => {
    const target = String(url);
    const body = options.body ? JSON.parse(options.body) : {};

    if (target.endsWith('/moderate')) {
      const text = String(body.text || '');
      const abusive = /(chutiya|madarchod|bhosdike|bsdk|fuck you)/i.test(text);
      return new Response(
        JSON.stringify({
          approved: !abusive,
          labels: abusive ? ['profanity_harassment'] : [],
          scores: { toxicity: abusive ? 0.95 : 0.02 },
          model: 'mock-ai-module',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (target.endsWith('/commentary')) {
      return new Response(
        JSON.stringify({
          commentary: `${body.batterName || 'Batter'} plays ${body.bowlerName || 'Bowler'}.`,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (target.endsWith('/ask')) {
      const facts = body.facts || {};
      let answer = 'The stored match data does not contain enough information to answer that question.';
      if (facts.topScorer) {
        answer = `${facts.topScorer.name} is the top scorer with ${facts.topScorer.runs} runs.`;
      } else if (facts.wickets !== undefined) {
        answer = `${facts.wickets} wickets have fallen in ${facts.overs} overs.`;
      }
      return new Response(JSON.stringify({ answer }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return originalFetch(url, options);
  };
}

describe('Krikbuzz Live MVP Backend Acceptance Tests', () => {
  before(async () => {
    mockAIServiceFetch();
    mongoServer = await MongoMemoryServer.create();
    await connectDB(mongoServer.getUri());
    await demoSimulator.ensureDemoMatch();

    // Seed an admin user directly in DB
    const adminHash = await bcrypt.hash('AdminPass123!', 10);
    await User.create({
      name: 'Admin User',
      email: 'admin@test.local',
      passwordHash: adminHash,
      role: 'admin',
    });

    httpServer = http.createServer(app);
    attachWebSocketServer(httpServer);
    await new Promise((resolve) => {
      httpServer.listen(0, () => {
        port = httpServer.address().port;
        resolve();
      });
    });
  });

  after(async () => {
    if (originalFetch) global.fetch = originalFetch;
    demoSimulator.pause();
    await new Promise((resolve) => httpServer.close(resolve));
    await disconnectDB();
    await mongoServer.stop();
  });

  describe('Auth and Roles', () => {
    it('GET /api/health returns { status: "ok" }', async () => {
      const res = await request(app).get('/api/health');
      assert.equal(res.status, 200);
      assert.deepEqual(res.body, { status: 'ok' });
    });

    it('Signup creates a fan even if role: "admin" is passed, and rejects duplicate email', async () => {
      const res = await request(app).post('/api/auth/signup').send({
        name: 'Fan One',
        email: 'fan1@test.local',
        password: 'password123',
        role: 'admin',
      });
      assert.equal(res.status, 201);
      assert.ok(res.body.token);
      assert.equal(res.body.user.role, 'fan');
      assert.equal(res.body.user.passwordHash, undefined);
      fanToken = res.body.token;

      const dup = await request(app).post('/api/auth/signup').send({
        name: 'Fan One Dup',
        email: 'fan1@test.local',
        password: 'password123',
      });
      assert.equal(dup.status, 409);

      const res2 = await request(app).post('/api/auth/signup').send({
        name: 'Fan Two',
        email: 'fan2@test.local',
        password: 'password123',
      });
      assert.equal(res2.status, 201);
      fan2Token = res2.body.token;
    });

    it('Login succeeds with valid credentials and fails with invalid credentials', async () => {
      const bad = await request(app).post('/api/auth/login').send({
        email: 'fan1@test.local',
        password: 'wrong-password',
      });
      assert.equal(bad.status, 401);

      const adminLogin = await request(app).post('/api/auth/login').send({
        email: 'admin@test.local',
        password: 'AdminPass123!',
      });
      assert.equal(adminLogin.status, 200);
      assert.equal(adminLogin.body.user.role, 'admin');
      adminToken = adminLogin.body.token;
    });

    it('Rejects unauthenticated requests and prevents fan from calling admin simulate endpoint', async () => {
      const noAuth = await request(app)
        .post('/api/matches/demo/simulate')
        .send({ action: 'step' });
      assert.equal(noAuth.status, 401);

      const fanCall = await request(app)
        .post('/api/matches/demo/simulate')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ action: 'step' });
      assert.equal(fanCall.status, 403);

      const adminCall = await request(app)
        .post('/api/matches/demo/simulate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ action: 'step' });
      assert.equal(adminCall.status, 200);
      assert.equal(adminCall.body.ball.seq, 1);
    });

    it('Allows fan and admin to view and update their profile credentials safely', async () => {
      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${fanToken}`);
      assert.equal(meRes.status, 200);
      assert.equal(meRes.body.user.email, 'fan1@test.local');

      // Wrong current password rejected when changing password
      const badPass = await request(app)
        .patch('/api/auth/profile')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ currentPassword: 'wrong', newPassword: 'newpassword123' });
      assert.equal(badPass.status, 401);

      // Update name + password with valid current password (role escalation ignored)
      const updateRes = await request(app)
        .patch('/api/auth/profile')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({
          name: 'Fan One Updated',
          currentPassword: 'password123',
          newPassword: 'newpassword123',
          role: 'admin',
        });
      assert.equal(updateRes.status, 200);
      assert.equal(updateRes.body.user.name, 'Fan One Updated');
      assert.equal(updateRes.body.user.role, 'fan');
      fanToken = updateRes.body.token;

      // Verify login works with new password
      const relogin = await request(app).post('/api/auth/login').send({
        email: 'fan1@test.local',
        password: 'newpassword123',
      });
      assert.equal(relogin.status, 200);

      // Restore original name for downstream leaderboard assertion
      const restoreName = await request(app)
        .patch('/api/auth/profile')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ name: 'Fan One' });
      assert.equal(restoreName.status, 200);
    });
  });

  describe('Score Calculation, Legal Balls & Predictions', () => {
    it('Allows predictions before over starts, locks once over starts, and scores exact/adjacent buckets', async () => {
      // Over 0 already started (seq 1). Over 1 (second over) has not started yet.
      const lockedAttempt = await request(app)
        .post('/api/matches/demo/predictions')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ innings: 1, over: 0, bucket: '6-10' });
      assert.equal(lockedAttempt.status, 409);

      const invalidBucket = await request(app)
        .post('/api/matches/demo/predictions')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ innings: 1, over: 1, bucket: '99+' });
      assert.equal(invalidBucket.status, 400);

      // Fan 1 predicts 6-10 for over 1; Fan 2 predicts 11+ for over 1
      const p1 = await request(app)
        .post('/api/matches/demo/predictions')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ innings: 1, over: 1, bucket: '6-10' });
      assert.equal(p1.status, 201);

      const dup = await request(app)
        .post('/api/matches/demo/predictions')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ innings: 1, over: 1, bucket: '0-5' });
      assert.equal(dup.status, 409);

      const p2 = await request(app)
        .post('/api/matches/demo/predictions')
        .set('Authorization', `Bearer ${fan2Token}`)
        .send({ innings: 1, over: 1, bucket: '11+' });
      assert.equal(p2.status, 201);

      // Finish over 0 first (add enough legal deliveries to reach 6 legal balls)
      let matchesRes = await request(app).get('/api/matches');
      let legalSoFar = matchesRes.body.matches[0].score.legalBalls;
      while (legalSoFar < 6) {
        const res = await recordDelivery('demo', {
          innings: 1,
          batterName: 'V. Kohli',
          bowlerName: 'M. Starc',
          runs: { batter: 1, extras: 0, total: 1 },
          extras: { type: 'none', runs: 0 },
        });
        legalSoFar = res.score.legalBalls;
      }

      // Now in over 1: bowl 1 wide (illegal -> does not increment legalBalls) + 6 legal balls totaling 8 runs (bucket 6-10)
      const wideRes = await recordDelivery('demo', {
        innings: 1,
        batterName: 'R. Sharma',
        bowlerName: 'P. Cummins',
        runs: { batter: 0, extras: 1, total: 1 },
        extras: { type: 'wide', runs: 1 },
      });
      assert.equal(wideRes.ball.isLegalDelivery, false);
      assert.equal(wideRes.score.legalBalls, 6);
      assert.equal(wideRes.score.overs, '1.0');

      const runsSequence = [1, 4, 0, 2, 0, 0]; // 1 wide + 7 = 8 runs total in over 1
      for (const r of runsSequence) {
        await recordDelivery('demo', {
          innings: 1,
          batterName: 'R. Sharma',
          bowlerName: 'P. Cummins',
          runs: { batter: r, extras: 0, total: r },
          extras: { type: 'none', runs: 0 },
        });
      }

      // Wait briefly for async over scoring
      await new Promise((r) => setTimeout(r, 150));

      const lbRes = await request(app).get('/api/matches/demo/leaderboard');
      assert.equal(lbRes.status, 200);
      assert.equal(lbRes.body.leaderboard.length, 2);
      // Fan 1 predicted 6-10 (exact -> 10 pts), Fan 2 predicted 11+ (adjacent -> 3 pts)
      assert.equal(lbRes.body.leaderboard[0].name, 'Fan One');
      assert.equal(lbRes.body.leaderboard[0].points, 10);
      assert.equal(lbRes.body.leaderboard[1].name, 'Fan Two');
      assert.equal(lbRes.body.leaderboard[1].points, 3);
    });
  });

  describe('WebSocket Replay & Live Delivery', () => {
    it('Replays balls with seq > since in ascending order and delivers live balls', async () => {
      const received = [];
      const ws = new WebSocket(`ws://localhost:${port}/ws?matchId=demo&since=5`);

      await new Promise((resolve, reject) => {
        ws.on('open', resolve);
        ws.on('error', reject);
      });

      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ball') {
          received.push(msg.seq);
        }
      });

      await new Promise((r) => setTimeout(r, 150));
      const countAfterReplay = received.length;
      assert.ok(countAfterReplay > 0, 'Should replay missed balls with seq > 5');
      assert.ok(received.every((seq) => seq > 5));

      // Trigger one new live ball
      await recordDelivery('demo', {
        innings: 1,
        batterName: 'V. Kohli',
        bowlerName: 'A. Zampa',
        runs: { batter: 6, extras: 0, total: 6 },
        extras: { type: 'none', runs: 0 },
      });

      await new Promise((r) => setTimeout(r, 150));
      assert.equal(received.length, countAfterReplay + 1);
      // Verify strictly ascending order
      for (let i = 1; i < received.length; i += 1) {
        assert.ok(received[i] > received[i - 1]);
      }

      ws.close();
    });
  });

  describe('Chat Moderation & Rate Limiting', () => {
    it('Approves normal criticism, rejects abuse with HTTP 422, and enforces 5 msg / 10s rate limit', async () => {
      chatRateLimiter.reset();

      const okCriticism = await request(app)
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ text: 'Terrible bowling in this over!' });
      assert.equal(okCriticism.status, 201);
      assert.equal(okCriticism.body.message.text, 'Terrible bowling in this over!');

      const abusive = await request(app)
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ text: 'Tu chutiya hai madarchod' });
      assert.equal(abusive.status, 422);
      assert.equal(abusive.body.error.code, 'MESSAGE_REJECTED');

      const savedAbusive = await ChatMessage.findOne({
        text: 'Tu chutiya hai madarchod',
      });
      assert.equal(savedAbusive, null);

      // Already sent 2 requests (1 approved + 1 rejected); send 3 more to hit 5, then 6th should 429
      for (let i = 0; i < 3; i += 1) {
        const res = await request(app)
          .post('/api/matches/demo/chat')
          .set('Authorization', `Bearer ${fanToken}`)
          .send({ text: `Nice shot ${i}` });
        assert.equal(res.status, 201);
      }

      const rateLimited = await request(app)
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ text: 'Sixth message too fast' });
      assert.equal(rateLimited.status, 429);
    });

    it('Persists chat history, allows owner edit/delete, and allows admin particular/complete deletion', async () => {
      // History should return persisted approved messages
      const historyRes = await request(app).get('/api/matches/demo/chat');
      assert.equal(historyRes.status, 200);
      assert.ok(historyRes.body.messages.length >= 1);
      const firstMsgId = historyRes.body.messages[0].id;

      // Another fan cannot edit or delete Fan 1's message
      const otherEdit = await request(app)
        .patch(`/api/matches/demo/chat/${firstMsgId}`)
        .set('Authorization', `Bearer ${fan2Token}`)
        .send({ text: 'Hijacked edit' });
      assert.equal(otherEdit.status, 403);

      const otherDel = await request(app)
        .delete(`/api/matches/demo/chat/${firstMsgId}`)
        .set('Authorization', `Bearer ${fan2Token}`);
      assert.equal(otherDel.status, 403);

      // Owner can edit their own message (moderated)
      const abusiveEdit = await request(app)
        .patch(`/api/matches/demo/chat/${firstMsgId}`)
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ text: 'Tu chutiya hai' });
      assert.equal(abusiveEdit.status, 422);

      const validEdit = await request(app)
        .patch(`/api/matches/demo/chat/${firstMsgId}`)
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ text: 'Updated: great comeback over!' });
      assert.equal(validEdit.status, 200);
      assert.equal(validEdit.body.message.text, 'Updated: great comeback over!');
      assert.ok(validEdit.body.message.editedAt);

      // Owner can delete their own message
      const ownerDel = await request(app)
        .delete(`/api/matches/demo/chat/${firstMsgId}`)
        .set('Authorization', `Bearer ${fanToken}`);
      assert.equal(ownerDel.status, 200);

      // Admin can delete any particular message
      const afterOwnerDel = await request(app).get('/api/matches/demo/chat');
      const secondMsgId = afterOwnerDel.body.messages[0].id;
      const adminDelOne = await request(app)
        .delete(`/api/matches/demo/chat/${secondMsgId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      assert.equal(adminDelOne.status, 200);

      // Fan cannot clear all chat; Admin can clear all chat
      const fanClear = await request(app)
        .delete('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${fanToken}`);
      assert.equal(fanClear.status, 403);

      const adminClear = await request(app)
        .delete('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${adminToken}`);
      assert.equal(adminClear.status, 200);

      const afterClear = await request(app).get('/api/matches/demo/chat');
      assert.equal(afterClear.body.messages.length, 0);
    });
  });

  describe('Ask the Match Grounding', () => {
    it('Answers supported match questions from DB facts and refuses unsupported questions', async () => {
      const supported = await request(app)
        .post('/api/matches/demo/ask')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ question: 'Who is the top scorer?' });
      assert.equal(supported.status, 200);
      assert.ok(supported.body.answer.includes('top scorer'));

      const playersOut = await request(app)
        .post('/api/matches/demo/ask')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ question: 'how many players are out' });
      assert.equal(playersOut.status, 200);
      assert.ok(!/does not contain enough information/i.test(playersOut.body.answer));

      const unsupported = await request(app)
        .post('/api/matches/demo/ask')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ question: 'Who will win the World Cup next year?' });
      assert.equal(unsupported.status, 200);
      assert.match(unsupported.body.answer, /does not contain enough information/i);
    });
  });
});
