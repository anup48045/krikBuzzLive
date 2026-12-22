const WebSocket = require('ws');
const Ball = require('../models/Ball');
const ChatMessage = require('../models/ChatMessage');
const Match = require('../models/Match');

/**
 * Race-safe replay-before-live delivery:
 * 1. Session is already registered with buffering = true.
 * 2. Read persisted balls with seq > since, sorted ascending.
 * 3. Send replayed balls in ascending order.
 * 4. Drain buffered live events in ascending order, skipping duplicates.
 * 5. Switch session.buffering = false for normal live delivery.
 */
async function replayAndAttachLive(session, matchKey, since) {
  const match = await Match.findOne({ matchKey }).lean();
  if (!match) {
    if (session.ws.readyState === WebSocket.OPEN) {
      session.ws.send(
        JSON.stringify({
          type: 'error',
          code: 'MATCH_NOT_FOUND',
          message: `Match "${matchKey}" was not found.`,
        })
      );
      session.ws.close(1008, 'Match not found');
    }
    return;
  }

  const cycleStart = Math.max(
    match.matchCycleStartSeq || 0,
    match.currentInnings === 1 ? match.activeInningsStartSeq || 0 : 0
  );
  const effectiveSince = since === 0 ? cycleStart : since;

  const persistedBalls = await Ball.find({
    matchId: match._id,
    seq: { $gt: effectiveSince },
  })
    .sort({ seq: 1 })
    .lean();

  let highestSentSeq = since;

  for (const ball of persistedBalls) {
    if (session.ws.readyState !== WebSocket.OPEN) return;
    const event = {
      type: 'ball',
      seq: ball.seq,
      matchId: matchKey,
      innings: ball.innings,
      over: ball.over,
      ballInOver: ball.ballInOver,
      batterName: ball.batterName,
      bowlerName: ball.bowlerName,
      runs: ball.runs,
      extras: ball.extras,
      isWicket: Boolean(ball.isWicket),
      wicketType: ball.wicketType || null,
      isLegalDelivery: Boolean(ball.isLegalDelivery),
      commentary: ball.commentary ?? null,
      createdAt: ball.createdAt,
    };
    session.ws.send(JSON.stringify(event));
    highestSentSeq = Math.max(highestSentSeq, ball.seq);
  }

  // Replay recent persisted chat messages so chat history survives page changes/reconnects
  const recentChats = await ChatMessage.find({ matchId: match._id })
    .sort({ createdAt: -1 })
    .limit(100);
  for (const chatDoc of recentChats.reverse()) {
    if (session.ws.readyState !== WebSocket.OPEN) return;
    session.ws.send(
      JSON.stringify({
        type: 'chat',
        message: chatDoc.toPublicJSON(),
      })
    );
  }

  // Drain buffered events in order, skipping any ball already sent
  const bufferedBalls = session.buffer
    .filter((ev) => ev.type === 'ball')
    .sort((a, b) => a.seq - b.seq);
  const bufferedOthers = session.buffer.filter((ev) => ev.type !== 'ball');

  for (const ev of bufferedBalls) {
    if (session.ws.readyState !== WebSocket.OPEN) return;
    if (ev.seq <= highestSentSeq) continue;
    session.ws.send(JSON.stringify(ev));
    highestSentSeq = ev.seq;
  }

  for (const ev of bufferedOthers) {
    if (session.ws.readyState !== WebSocket.OPEN) return;
    session.ws.send(JSON.stringify(ev));
  }

  session.lastSentSeq = highestSentSeq;
  session.buffer = [];
  session.buffering = false;
}

module.exports = { replayAndAttachLive };
