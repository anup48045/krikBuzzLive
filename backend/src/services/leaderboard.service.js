const Match = require('../models/Match');
const Prediction = require('../models/Prediction');
const { AppError } = require('../utils/apiResponse');

async function getLeaderboard(matchKey) {
  const match = await Match.findOne({ matchKey }).lean();
  if (!match) {
    throw new AppError(404, 'MATCH_NOT_FOUND', `Match "${matchKey}" not found.`);
  }

  const rows = await Prediction.aggregate([
    {
      $match: {
        matchId: match._id,
        status: 'scored',
      },
    },
    {
      $group: {
        _id: '$userId',
        points: { $sum: '$points' },
        correctPredictions: {
          $sum: { $cond: [{ $eq: ['$points', 10] }, 1, 0] },
        },
        earliestScoredAt: { $min: '$scoredAt' },
      },
    },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'userDoc',
      },
    },
    {
      $unwind: {
        path: '$userDoc',
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $sort: {
        points: -1,
        correctPredictions: -1,
        earliestScoredAt: 1,
        _id: 1,
      },
    },
  ]);

  return rows.map((row, idx) => ({
    userId: row._id.toString(),
    name: row.userDoc?.name || 'Fan',
    points: row.points,
    correctPredictions: row.correctPredictions,
    rank: idx + 1,
  }));
}

module.exports = { getLeaderboard };
