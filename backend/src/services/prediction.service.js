const Ball = require('../models/Ball');
const Match = require('../models/Match');
const Prediction = require('../models/Prediction');
const { AppError } = require('../utils/apiResponse');
const eventPublisher = require('../websocket/eventPublisher');

const VALID_BUCKETS = ['0-5', '6-10', '11+'];

function getBucketForRuns(runs) {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

function calculatePredictionPoints(predictedBucket, actualRuns) {
  const actualBucket = getBucketForRuns(actualRuns);
  if (predictedBucket === actualBucket) return 10;
  const diff = Math.abs(
    VALID_BUCKETS.indexOf(predictedBucket) - VALID_BUCKETS.indexOf(actualBucket)
  );
  return diff === 1 ? 3 : 0;
}

async function submitPrediction(matchKey, userId, { innings, over, bucket }) {
  if (!VALID_BUCKETS.includes(bucket)) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Bucket must be one of "0-5", "6-10", or "11+".'
    );
  }

  const parsedInnings = Number(innings);
  const parsedOver = Number(over);
  if (!Number.isInteger(parsedInnings) || parsedInnings < 1) {
    throw new AppError(400, 'VALIDATION_ERROR', 'innings must be a positive integer.');
  }
  if (!Number.isInteger(parsedOver) || parsedOver < 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'over must be a non-negative integer.');
  }

  const match = await Match.findOne({ matchKey }).lean();
  if (!match) {
    throw new AppError(404, 'MATCH_NOT_FOUND', `Match "${matchKey}" not found.`);
  }

  // Server-side lock check: reject if innings has passed or over has already started
  if (parsedInnings < (match.currentInnings || 1)) {
    throw new AppError(
      409,
      'PREDICTION_LOCKED',
      'Predictions are locked for completed innings.'
    );
  }

  const currentLegalBalls = match.currentScore?.legalBalls ?? 0;
  const currentOver = Math.floor(currentLegalBalls / 6);

  if (parsedInnings === (match.currentInnings || 1) && parsedOver < currentOver) {
    throw new AppError(
      409,
      'PREDICTION_LOCKED',
      'Predictions are locked because this over has already completed.'
    );
  }

  const overStarted = await Ball.exists({
    matchId: match._id,
    innings: parsedInnings,
    over: parsedOver,
    seq: { $gt: match.activeInningsStartSeq || 0 },
  });

  if (overStarted) {
    throw new AppError(
      409,
      'PREDICTION_LOCKED',
      'Predictions are locked once the first delivery of the over begins.'
    );
  }

  try {
    const prediction = await Prediction.create({
      matchId: match._id,
      userId,
      innings: parsedInnings,
      over: parsedOver,
      bucket,
      status: 'pending',
    });
    return prediction.toPublicJSON();
  } catch (err) {
    if (err && err.code === 11000) {
      throw new AppError(
        409,
        'DUPLICATE_PREDICTION',
        'You have already submitted a prediction for this over.'
      );
    }
    throw err;
  }
}

/**
 * Score all pending predictions for a completed over idempotently.
 */
async function scoreCompletedOver(matchObjectId, matchKey, innings, over) {
  const pending = await Prediction.find({
    matchId: matchObjectId,
    innings,
    over,
    status: 'pending',
  }).lean();

  if (pending.length === 0) return { scoredCount: 0 };

  const match = await Match.findById(matchObjectId).lean();
  const minSeq = match?.activeInningsStartSeq || 0;

  const overBalls = await Ball.find({
    matchId: matchObjectId,
    innings,
    over,
    seq: { $gt: minSeq },
  }).lean();

  const actualRuns = overBalls.reduce((sum, b) => sum + (b?.runs?.total ?? 0), 0);
  const now = new Date();
  let scoredCount = 0;

  for (const pred of pending) {
    const points = calculatePredictionPoints(pred.bucket, actualRuns);
    const updated = await Prediction.findOneAndUpdate(
      { _id: pred._id, status: 'pending' },
      {
        $set: {
          status: 'scored',
          actualRuns,
          points,
          scoredAt: now,
        },
      },
      { new: true }
    );
    if (updated) scoredCount += 1;
  }

  if (scoredCount > 0 && matchKey) {
    eventPublisher.publish(matchKey, {
      type: 'prediction_scored',
      matchId: matchKey,
      innings,
      over,
      actualRuns,
    });
  }

  return { scoredCount, actualRuns };
}

module.exports = {
  VALID_BUCKETS,
  getBucketForRuns,
  calculatePredictionPoints,
  submitPrediction,
  scoreCompletedOver,
};
