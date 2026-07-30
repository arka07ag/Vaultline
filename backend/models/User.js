const mongoose = require('mongoose');

/*
 * A "user" in Vaultline is either:
 *  - a real signup (email + password), or
 *  - an auto-provisioned demo device user (deviceId only) created transparently
 *    by the frontend on first load, so the existing no-login UI keeps working
 *    while still being backed by real auth (JWT + bcrypt) under the hood.
 *
 * Voice enrollment (fingerprint vector) and the spoken PIN live here because
 * they are authentication factors, same as password.
 */
const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      lowercase: true,
      trim: true,
      sparse: true,
      unique: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email address'],
    },
    passwordHash: { type: String, select: false },
    deviceId: { type: String, index: true, unique: true, sparse: true },
    displayName: { type: String, default: 'Vaultline User' },

    // Voice biometrics (simplified 8-band energy fingerprint, see frontend js/04-audio-fingerprint.js)
    voiceProfile: { type: [Number], default: null, select: false },
    voiceEnrolled: { type: Boolean, default: false },

    // Spoken 4-digit transaction PIN, stored hashed - never in plain text.
    pinHash: { type: String, default: null, select: false },
    pinSet: { type: Boolean, default: false },

    failedVoiceAttempts: { type: Number, default: 0 },
    failedPinAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null },
  },
  { timestamps: true }
);

userSchema.index({ createdAt: -1 });

module.exports = mongoose.model('User', userSchema);
