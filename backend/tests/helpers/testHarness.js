const http = require('node:http');
const bcrypt = require('bcryptjs');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { connectDB, disconnectDB } = require('../../src/config/db');
const app = require('../../src/app');
const { attachWebSocketServer } = require('../../src/websocket/wsServer');
const demoSimulator = require('../../src/simulator/demoSimulator');
const User = require('../../src/models/User');

async function startTestEnv() {
  const originalFetch = global.fetch;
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
      let answer =
        'The stored match data does not contain enough information to answer that question.';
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

  const mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
  await demoSimulator.ensureDemoMatch();

  const adminHash = await bcrypt.hash('AdminPass123!', 10);
  await User.create({
    name: 'Admin User',
    email: 'admin@test.local',
    passwordHash: adminHash,
    role: 'admin',
  });

  const httpServer = http.createServer(app);
  attachWebSocketServer(httpServer);
  const port = await new Promise((resolve) => {
    httpServer.listen(0, () => resolve(httpServer.address().port));
  });

  async function stop() {
    global.fetch = originalFetch;
    demoSimulator.pause();
    await new Promise((resolve) => httpServer.close(resolve));
    await disconnectDB();
    await mongoServer.stop();
  }

  return { app, port, stop };
}

async function signupFan(appInstance, { name, email, password = 'password123' }) {
  const res = await request(appInstance).post('/api/auth/signup').send({
    name,
    email,
    password,
  });
  return res.body;
}

async function loginUser(appInstance, { email, password }) {
  const res = await request(appInstance).post('/api/auth/login').send({
    email,
    password,
  });
  return res.body;
}

module.exports = { startTestEnv, signupFan, loginUser };
