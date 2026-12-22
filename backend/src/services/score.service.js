const Ball = require('../models/Ball');
const Match = require('../models/Match');
const { computeScoreSnapshot } = require('../utils/overs');

/**
 * Recompute authoritative match score from persisted Ball records for the active innings.
 */
async function recalculateMatchScore(matchDoc) {
  const inningsBalls = await Ball.find({
    matchId: matchDoc._id,
    innings: matchDoc.currentInnings,
    seq: { $gt: matchDoc.activeInningsStartSeq || 0 },
  })
    .sort({ seq: 1 })
    .lean();

  const snapshot = computeScoreSnapshot(inningsBalls);
  matchDoc.currentScore = snapshot;
  await matchDoc.save();
  return snapshot;
}

module.exports = { recalculateMatchScore };
