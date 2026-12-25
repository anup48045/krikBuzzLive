const mongoose = require('mongoose');

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    shortName: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    matchKey: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    teamA: {
      type: teamSchema,
      required: true,
    },
    teamB: {
      type: teamSchema,
      required: true,
    },
    status: {
      type: String,
      enum: ['live', 'completed', 'upcoming'],
      default: 'live',
    },
    currentInnings: {
      type: Number,
      default: 1,
      min: 1,
    },
    battingTeam: {
      type: String,
      default: '',
    },
    bowlingTeam: {
      type: String,
      default: '',
    },
    currentScore: {
      runs: { type: Number, default: 0 },
      wickets: { type: Number, default: 0 },
      legalBalls: { type: Number, default: 0 },
      overs: { type: String, default: '0.0' },
      runRate: { type: Number, default: 0 },
    },
    // Atomic sequence counter per match; never reset on restart
    nextSeq: {
      type: Number,
      default: 0,
    },
    // Tracks the current loop's starting seq so score snapshots only reflect the active innings/loop
    activeInningsStartSeq: {
      type: Number,
      default: 0,
    },
    // Tracks the current match cycle's starting seq (resets when Innings 2 finishes and loops to Innings 1)
    matchCycleStartSeq: {
      type: Number,
      default: 0,
    },
    target: {
      type: Number,
      default: null,
    },
  },
  { timestamps: true }
);

matchSchema.index({ matchKey: 1 }, { unique: true });
matchSchema.index({ status: 1 });

matchSchema.methods.toSummaryJSON = function toSummaryJSON() {
  return {
    id: this.matchKey,
    matchKey: this.matchKey,
    title: this.title,
    teamA: this.teamA,
    teamB: this.teamB,
    status: this.status,
    currentInnings: this.currentInnings,
    battingTeam: this.battingTeam,
    bowlingTeam: this.bowlingTeam,
    target: this.target ?? null,
    lastSeq: this.nextSeq ?? 0,
    score: {
      runs: this.currentScore?.runs ?? 0,
      wickets: this.currentScore?.wickets ?? 0,
      legalBalls: this.currentScore?.legalBalls ?? 0,
      overs: this.currentScore?.overs ?? '0.0',
      runRate: this.currentScore?.runRate ?? 0,
    },
  };
};

module.exports = mongoose.model('Match', matchSchema);
