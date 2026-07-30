const mongoose = require('mongoose');

/*
 * Scaffolded for future extension (e.g. email/SMS step-up verification on
 * high-value transfers). Not wired into the current voice+PIN auth flow,
 * which is the demo's primary authentication path.
 */
const otpSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    codeHash: { type: String, required: true },
    purpose: { type: String, enum: ['transfer', 'login', 'reset'], default: 'transfer' },
    used: { type: Boolean, default: false },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('OTP', otpSchema);
