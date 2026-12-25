const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const WebSocket = require('ws');
const { recordDelivery } = require('../../src/services/ball.service');
const { startTestEnv } = require('../helpers/testHarness');

describe('Integration: WebSocket Replay & 50-Client Fan-out', () => {
  let envCtx;

  before(async () => {
    envCtx = await startTestEnv();
    for (let i = 0; i < 6; i += 1) {
      await recordDelivery('demo', {
        innings: 1,
        batterName: 'V. Kohli',
        bowlerName: 'P. Cummins',
        runs: { batter: 1, extras: 0, total: 1 },
        extras: { type: 'none', runs: 0 },
      });
    }
  });

  after(async () => {
    await envCtx.stop();
  });

  it('Replays balls with seq > since in ascending order and delivers live balls', async () => {
    const received = [];
    const ws = new WebSocket(`ws://localhost:${envCtx.port}/ws?matchId=demo&since=3`);

    await new Promise((resolve, reject) => {
      ws.on('open', resolve);
      ws.on('error', reject);
    });

    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'ball') received.push(msg.seq);
    });

    await new Promise((r) => setTimeout(r, 150));
    assert.deepEqual(received, [4, 5, 6]);

    await recordDelivery('demo', {
      innings: 1,
      batterName: 'V. Kohli',
      bowlerName: 'A. Zampa',
      runs: { batter: 6, extras: 0, total: 6 },
      extras: { type: 'none', runs: 0 },
    });

    await new Promise((r) => setTimeout(r, 150));
    assert.deepEqual(received, [4, 5, 6, 7]);
    ws.close();
  });

  it('Delivers live ball events to 50 concurrent WebSocket clients within 1 second', async () => {
    const CLIENT_COUNT = 50;
    const matchesRes = await request(envCtx.app).get('/api/matches');
    const currentSeq = matchesRes.body.matches[0].lastSeq;
    const targetSeq = currentSeq + 1;

    const sockets = [];
    const deliveryPromises = [];

    for (let i = 0; i < CLIENT_COUNT; i += 1) {
      const ws = new WebSocket(`ws://localhost:${envCtx.port}/ws?matchId=demo&since=${currentSeq}`);
      sockets.push(ws);
      deliveryPromises.push(
        new Promise((resolve, reject) => {
          const timeout = setTimeout(
            () => reject(new Error(`Client ${i} timed out waiting for seq ${targetSeq}`)),
            1000
          );
          ws.on('message', (raw) => {
            const msg = JSON.parse(raw.toString());
            if (msg.type === 'ball' && msg.seq === targetSeq) {
              clearTimeout(timeout);
              resolve(performance.now());
            }
          });
          ws.on('error', reject);
        })
      );
    }

    await Promise.all(
      sockets.map(
        (ws) =>
          new Promise((resolve, reject) => {
            if (ws.readyState === WebSocket.OPEN) return resolve();
            ws.once('open', resolve);
            ws.once('error', reject);
          })
      )
    );

    await new Promise((r) => setTimeout(r, 100));

    const startMs = performance.now();
    await recordDelivery('demo', {
      innings: 1,
      batterName: 'R. Sharma',
      bowlerName: 'M. Starc',
      runs: { batter: 4, extras: 0, total: 4 },
      extras: { type: 'none', runs: 0 },
    });

    const receivedTimes = await Promise.all(deliveryPromises);
    const maxLatencyMs = Math.max(...receivedTimes.map((t) => t - startMs));

    assert.equal(receivedTimes.length, CLIENT_COUNT);
    assert.ok(maxLatencyMs < 1000);
    console.log(
      `[50-Client WS Load Test] ${CLIENT_COUNT}/${CLIENT_COUNT} clients received ball seq=${targetSeq} in ${maxLatencyMs.toFixed(2)}ms`
    );

    for (const ws of sockets) ws.close();
  });
});
