const mongoose = require('mongoose');

const voiceCommandSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    transcript: { type: String, required: true },
    intentType: {
      type: String,
      enum: ['balance', 'history', 'transfer', 'unclear_transfer', 'cancel', 'unknown'],
      required: true,
    },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

voiceCommandSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('VoiceCommand', voiceCommandSchema);
