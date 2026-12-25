const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const ChatMessage = require('../../src/models/ChatMessage');
const { chatRateLimiter } = require('../../src/middleware/rateLimit');
const { startTestEnv, signupFan, loginUser } = require('../helpers/testHarness');

describe('Integration: Fan Chat, Moderation & Rate Limit', () => {
  let envCtx;
  let fanToken;
  let fan2Token;
  let adminToken;

  before(async () => {
    envCtx = await startTestEnv();
    fanToken = (await signupFan(envCtx.app, { name: 'Chat Fan 1', email: 'c1@test.local' })).token;
    fan2Token = (await signupFan(envCtx.app, { name: 'Chat Fan 2', email: 'c2@test.local' })).token;
    adminToken = (await loginUser(envCtx.app, { email: 'admin@test.local', password: 'AdminPass123!' })).token;
  });

  after(async () => {
    await envCtx.stop();
  });

  it('Approves criticism, blocks abuse with 422, and enforces 5 msg / 10s rate limit', async () => {
    chatRateLimiter.reset();

    const ok = await request(envCtx.app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'Terrible bowling in this over!' });
    assert.equal(ok.status, 201);

    const rejected = await request(envCtx.app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'Tu chutiya hai madarchod' });
    assert.equal(rejected.status, 422);
    assert.equal(rejected.body.error.code, 'MESSAGE_REJECTED');

    const savedAbusive = await ChatMessage.findOne({ text: 'Tu chutiya hai madarchod' });
    assert.equal(savedAbusive, null);

    for (let i = 0; i < 3; i += 1) {
      const r = await request(envCtx.app)
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ text: `Msg ${i}` });
      assert.equal(r.status, 201);
    }

    const limited = await request(envCtx.app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'Sixth too fast' });
    assert.equal(limited.status, 429);
  });

  it('Persists chat history, allows owner edit/delete, and admin single/full clear', async () => {
    const history = await request(envCtx.app).get('/api/matches/demo/chat');
    assert.equal(history.status, 200);
    assert.ok(history.body.messages.length >= 2);
    const msgId = history.body.messages[0].id;

    const otherEdit = await request(envCtx.app)
      .patch(`/api/matches/demo/chat/${msgId}`)
      .set('Authorization', `Bearer ${fan2Token}`)
      .send({ text: 'Hijack' });
    assert.equal(otherEdit.status, 403);

    const validEdit = await request(envCtx.app)
      .patch(`/api/matches/demo/chat/${msgId}`)
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'Edited message!' });
    assert.equal(validEdit.status, 200);
    assert.ok(validEdit.body.message.editedAt);

    const ownerDel = await request(envCtx.app)
      .delete(`/api/matches/demo/chat/${msgId}`)
      .set('Authorization', `Bearer ${fanToken}`);
    assert.equal(ownerDel.status, 200);

    const fanClear = await request(envCtx.app)
      .delete('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`);
    assert.equal(fanClear.status, 403);

    const adminClear = await request(envCtx.app)
      .delete('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminClear.status, 200);

    const empty = await request(envCtx.app).get('/api/matches/demo/chat');
    assert.equal(empty.body.messages.length, 0);
  });
});
