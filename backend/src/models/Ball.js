const mongoose = require('mongoose');

const ballSchema = new mongoose.Schema(
  {
    matchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      required: true,
    },
    seq: {
      type: Number,
      required: true,
    },
    innings: {
      type: Number,
      required: true,
      min: 1,
    },
    // Zero-based over index (presented as over + 1 in the UI)
    over: {
      type: Number,
      required: true,
      min: 0,
    },
    // Legal-ball position within the over (1..6 for legal deliveries; current count for illegal)
    ballInOver: {
      type: Number,
      required: true,
      min: 0,
    },
    batterName: {
      type: String,
      default: 'Batter',
      trim: true,
    },
    bowlerName: {
      type: String,
      default: 'Bowler',
      trim: true,
    },
    runs: {
      batter: { type: Number, default: 0, min: 0 },
      extras: { type: Number, default: 0, min: 0 },
      total: { type: Number, default: 0, min: 0 },
    },
    extras: {
      type: {
        type: String,
        enum: ['none', 'wide', 'no_ball', 'bye', 'leg_bye', 'penalty'],
        default: 'none',
      },
      runs: { type: Number, default: 0, min: 0 },
    },
    isWicket: {
      type: Boolean,
      default: false,
    },
    wicketType: {
      type: String,
      default: null,
    },
    isLegalDelivery: {
      type: Boolean,
      required: true,
    },
    commentary: {
      type: String,
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { versionKey: false }
);

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, innings: 1, seq: 1 });
ballSchema.index({ matchId: 1, innings: 1, over: 1 });

ballSchema.methods.toEventJSON = function toEventJSON(matchKey = null) {
  return {
    type: 'ball',
    seq: this.seq,
    matchId: matchKey || this.matchId?.toString(),
    innings: this.innings,
    over: this.over,
    ballInOver: this.ballInOver,
    batterName: this.batterName,
    bowlerName: this.bowlerName,
    runs: {
      batter: this.runs?.batter ?? 0,
      extras: this.runs?.extras ?? 0,
      total: this.runs?.total ?? 0,
    },
    extras: {
      type: this.extras?.type ?? 'none',
      runs: this.extras?.runs ?? 0,
    },
    isWicket: Boolean(this.isWicket),
    wicketType: this.wicketType || null,
    isLegalDelivery: Boolean(this.isLegalDelivery),
    commentary: this.commentary ?? null,
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('Ball', ballSchema);
