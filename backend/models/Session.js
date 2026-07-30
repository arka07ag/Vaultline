const mongoose = require('mongoose');

/*
 * JWTs are stateless, but we keep a lightweight session record so a user's
 * active/past sessions are auditable and can be revoked (logout).
 */
const sessionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenId: { type: String, required: true, unique: true }, // jti claim
    userAgent: { type: String, default: '' },
    ip: { type: String, default: '' },
    revoked: { type: Boolean, default: false },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Session', sessionSchema);
