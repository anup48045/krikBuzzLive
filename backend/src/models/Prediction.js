const mongoose = require('mongoose');

const predictionSchema = new mongoose.Schema(
  {
    matchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    innings: {
      type: Number,
      required: true,
      min: 1,
    },
    // Zero-based over index matching Ball.over
    over: {
      type: Number,
      required: true,
      min: 0,
    },
    bucket: {
      type: String,
      enum: ['0-5', '6-10', '11+'],
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'scored'],
      default: 'pending',
    },
    actualRuns: {
      type: Number,
      default: null,
    },
    points: {
      type: Number,
      default: 0,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    scoredAt: {
      type: Date,
      default: null,
    },
  },
  { versionKey: false }
);

predictionSchema.index(
  { matchId: 1, userId: 1, innings: 1, over: 1 },
  { unique: true }
);
predictionSchema.index({ matchId: 1, points: -1 });

predictionSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    innings: this.innings,
    over: this.over,
    bucket: this.bucket,
    status: this.status,
    actualRuns: this.actualRuns,
    points: this.points,
    createdAt: this.createdAt,
    scoredAt: this.scoredAt,
  };
};

module.exports = mongoose.model('Prediction', predictionSchema);
