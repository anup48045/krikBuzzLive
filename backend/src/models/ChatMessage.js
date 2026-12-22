const mongoose = require('mongoose');

const chatMessageSchema = new mongoose.Schema(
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
    userName: {
      type: String,
      required: true,
      trim: true,
    },
    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 280,
    },
    moderation: {
      status: {
        type: String,
        enum: ['approved'],
        default: 'approved',
      },
      model: { type: String, default: 'builtin-hinglish-guard' },
      labels: { type: [String], default: [] },
      scores: { type: mongoose.Schema.Types.Mixed, default: {} },
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    editedAt: {
      type: Date,
      default: null,
    },
  },
  { versionKey: false }
);

chatMessageSchema.index({ matchId: 1, createdAt: -1 });

chatMessageSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    userId: this.userId.toString(),
    userName: this.userName,
    text: this.text,
    createdAt: this.createdAt,
    editedAt: this.editedAt || null,
  };
};

module.exports = mongoose.model('ChatMessage', chatMessageSchema);
