const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { startTestEnv, loginUser } = require('../helpers/testHarness');

describe('Integration: Auth, Roles & Profile', () => {
  let envCtx;
  let fanToken;
  let adminToken;

  before(async () => {
    envCtx = await startTestEnv();
  });

  after(async () => {
    await envCtx.stop();
  });

  it('GET /api/health returns { status: "ok" }', async () => {
    const res = await request(envCtx.app).get('/api/health');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { status: 'ok' });
  });

  it('Public signup creates fan (ignoring role: "admin") and rejects duplicate email', async () => {
    const res = await request(envCtx.app).post('/api/auth/signup').send({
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

    const dup = await request(envCtx.app).post('/api/auth/signup').send({
      name: 'Fan Dup',
      email: 'fan1@test.local',
      password: 'password123',
    });
    assert.equal(dup.status, 409);
  });

  it('Login validates credentials and enforces admin authorization on /simulate', async () => {
    const bad = await request(envCtx.app).post('/api/auth/login').send({
      email: 'fan1@test.local',
      password: 'wrong',
    });
    assert.equal(bad.status, 401);

    const adminLogin = await loginUser(envCtx.app, {
      email: 'admin@test.local',
      password: 'AdminPass123!',
    });
    adminToken = adminLogin.token;

    const noAuth = await request(envCtx.app)
      .post('/api/matches/demo/simulate')
      .send({ action: 'step' });
    assert.equal(noAuth.status, 401);

    const fanCall = await request(envCtx.app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ action: 'step' });
    assert.equal(fanCall.status, 403);

    const adminCall = await request(envCtx.app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'step' });
    assert.equal(adminCall.status, 200);
    assert.equal(adminCall.body.ball.seq, 1);
  });

  it('Allows users to view and update profile credentials safely', async () => {
    const me = await request(envCtx.app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${fanToken}`);
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, 'fan1@test.local');

    const wrongCur = await request(envCtx.app)
      .patch('/api/auth/profile')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ currentPassword: 'wrong', newPassword: 'newpassword123' });
    assert.equal(wrongCur.status, 401);

    const updated = await request(envCtx.app)
      .patch('/api/auth/profile')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({
        name: 'Fan One Updated',
        currentPassword: 'password123',
        newPassword: 'newpassword123',
        role: 'admin',
      });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.user.name, 'Fan One Updated');
    assert.equal(updated.body.user.role, 'fan');
  });
});
