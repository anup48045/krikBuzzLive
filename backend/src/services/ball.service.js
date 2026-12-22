const Ball = require('../models/Ball');
const Match = require('../models/Match');
const { AppError } = require('../utils/apiResponse');
const { isLegalExtrasType, formatOvers, calculateRunRate } = require('../utils/overs');
const eventPublisher = require('../websocket/eventPublisher');
const { enqueueCommentary } = require('../jobs/commentaryQueue');
const { scoreCompletedOver } = require('./prediction.service');

/**
 * Process, validate, persist, and publish a delivery.
 * Sequence allocation is atomic via Match.findOneAndUpdate($inc: { nextSeq: 1 }).
 * Ball is ALWAYS persisted before WebSocket broadcast.
 * AI commentary is enqueued asynchronously and never blocks score delivery.
 */
async function recordDelivery(matchKey, deliveryInput) {
  const updatedMatch = await Match.findOneAndUpdate(
    { matchKey },
    { $inc: { nextSeq: 1 } },
    { new: true }
  );

  if (!updatedMatch) {
    throw new AppError(404, 'MATCH_NOT_FOUND', `Match "${matchKey}" not found.`);
  }

  const seq = updatedMatch.nextSeq;
  const extrasType = deliveryInput?.extras?.type || 'none';
  const extrasRuns = Number(deliveryInput?.extras?.runs || 0);
  const batterRuns = Number(deliveryInput?.runs?.batter || 0);
  const totalRuns = batterRuns + extrasRuns;
  const isLegal = isLegalExtrasType(extrasType);
  const isWicket = Boolean(deliveryInput?.isWicket);

  const prevLegalBalls = updatedMatch.currentScore?.legalBalls ?? 0;
  const prevRuns = updatedMatch.currentScore?.runs ?? 0;
  const prevWickets = updatedMatch.currentScore?.wickets ?? 0;

  const over = Number.isInteger(deliveryInput?.over)
    ? deliveryInput.over
    : Math.floor(prevLegalBalls / 6);

  const newLegalBalls = isLegal ? prevLegalBalls + 1 : prevLegalBalls;
  const ballInOver = isLegal
    ? ((newLegalBalls - 1) % 6) + 1
    : prevLegalBalls % 6;

  const ballDoc = await Ball.create({
    matchId: updatedMatch._id,
    seq,
    innings: deliveryInput?.innings ?? updatedMatch.currentInnings ?? 1,
    over,
    ballInOver,
    batterName: deliveryInput?.batterName || 'Batter',
    bowlerName: deliveryInput?.bowlerName || 'Bowler',
    runs: {
      batter: batterRuns,
      extras: extrasRuns,
      total: totalRuns,
    },
    extras: {
      type: extrasType,
      runs: extrasRuns,
    },
    isWicket,
    wicketType: isWicket ? deliveryInput?.wicketType || 'caught' : null,
    isLegalDelivery: isLegal,
    commentary: null,
  });

  const newRuns = prevRuns + totalRuns;
  const newWickets = isWicket ? prevWickets + 1 : prevWickets;
  const newScore = {
    runs: newRuns,
    wickets: newWickets,
    legalBalls: newLegalBalls,
    overs: formatOvers(newLegalBalls),
    runRate: calculateRunRate(newRuns, newLegalBalls),
  };

  updatedMatch.currentScore = newScore;
  await updatedMatch.save();

  const ballEvent = {
    ...ballDoc.toEventJSON(updatedMatch.matchKey),
    score: newScore,
    target: updatedMatch.target ?? null,
  };

  // Publish immediately after persistence
  eventPublisher.publish(updatedMatch.matchKey, ballEvent);

  // Score predictions idempotently if this legal delivery closed an over
  if (isLegal && newLegalBalls > 0 && newLegalBalls % 6 === 0) {
    scoreCompletedOver(updatedMatch._id, updatedMatch.matchKey, ballDoc.innings, over).catch(
      (err) => console.error('[PredictionScoringError]', err?.message || err)
    );
  }

  // Enqueue asynchronous AI commentary (never blocks live score)
  enqueueCommentary(ballDoc, updatedMatch.matchKey);

  return { ball: ballEvent, score: newScore };
}

async function getBallsSince(matchKey, since = 0, limit = 500) {
  const match = await Match.findOne({ matchKey }).lean();
  if (!match) {
    throw new AppError(404, 'MATCH_NOT_FOUND', `Match "${matchKey}" not found.`);
  }

  const cycleStart = Math.max(
    match.matchCycleStartSeq || 0,
    match.currentInnings === 1 ? match.activeInningsStartSeq || 0 : 0
  );
  const effectiveSince = since === 0 ? cycleStart : since;

  const balls = await Ball.find({
    matchId: match._id,
    seq: { $gt: effectiveSince },
  })
    .sort({ seq: 1 })
    .limit(limit)
    .lean();

  return balls.map((b) => ({
    type: 'ball',
    seq: b.seq,
    matchId: matchKey,
    innings: b.innings,
    over: b.over,
    ballInOver: b.ballInOver,
    batterName: b.batterName,
    bowlerName: b.bowlerName,
    runs: b.runs,
    extras: b.extras,
    isWicket: Boolean(b.isWicket),
    wicketType: b.wicketType || null,
    isLegalDelivery: Boolean(b.isLegalDelivery),
    commentary: b.commentary ?? null,
    createdAt: b.createdAt,
  }));
}

module.exports = { recordDelivery, getBallsSince };
