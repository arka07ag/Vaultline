const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/User');
const Session = require('../models/Session');
const ActivityLog = require('../models/ActivityLog');
const asyncHandler = require('../utils/asyncHandler');
const cosineSim = require('../utils/cosineSim');
const {
  provisionWallet,
  seedDemoTransactions,
  issueSession,
  findOrCreateDemoUser,
  hashPassword,
} = require('../services/authService');

const VOICE_MATCH_THRESHOLD = 0.88;
const MAX_FAILED_ATTEMPTS = 3;
const LOCK_MINUTES = 5;

function log(userId, action, meta, req) {
  ActivityLog.create({ user: userId, action, meta, ip: req.ip }).catch(() => {});
}

function sanitizeUser(user) {
  return {
    id: user._id,
    email: user.email || null,
    deviceId: user.deviceId || null,
    displayName: user.displayName,
    voiceEnrolled: user.voiceEnrolled,
    pinSet: user.pinSet,
  };
}

// ---------------- Real email/password auth ----------------

const signup = asyncHandler(async (req, res) => {
  const { email, password, displayName } = req.body;
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) return res.status(409).json({ success: false, message: 'Email already registered' });

  const passwordHash = await hashPassword(password);
  const user = await User.create({ email: email.toLowerCase(), passwordHash, displayName: displayName || 'Vaultline User' });
  await provisionWallet(user._id);
  await seedDemoTransactions(user._id);

  const token = await issueSession(user, req);
  log(user._id, 'signup', {}, req);
  res.status(201).json({ success: true, token, user: sanitizeUser(user) });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user || !user.passwordHash) {
    return res.status(401).json({ success: false, message: 'Invalid email or password' });
  }
  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) return res.status(401).json({ success: false, message: 'Invalid email or password' });

  const token = await issueSession(user, req);
  log(user._id, 'login', {}, req);
  res.json({ success: true, token, user: sanitizeUser(user) });
});

// ---------------- Demo device auth (used by the existing no-login frontend) ----------------
// The frontend generates/stores a random deviceId in localStorage on first run and calls
// this silently on load. It goes through the same hashing/JWT/session machinery as
// signup/login above - it's just provisioned by device instead of by email+password.

const demoLogin = asyncHandler(async (req, res) => {
  const { deviceId } = req.body;
  const { user, created } = await findOrCreateDemoUser(deviceId);
  const token = await issueSession(user, req);
  log(user._id, created ? 'demo_signup' : 'demo_login', {}, req);
  res.json({ success: true, token, user: sanitizeUser(user), created });
});

const me = asyncHandler(async (req, res) => {
  res.json({ success: true, user: sanitizeUser(req.user) });
});

const logout = asyncHandler(async (req, res) => {
  await Session.updateOne({ tokenId: req.tokenId }, { revoked: true });
  log(req.user._id, 'logout', {}, req);
  res.json({ success: true, message: 'Logged out' });
});

// ---------------- Voice ID enrollment + verification ----------------

const enrollVoice = asyncHandler(async (req, res) => {
  const { fingerprint } = req.body; // number[8] averaged energy-band vector
  req.user.voiceProfile = fingerprint;
  req.user.voiceEnrolled = true;
  req.user.failedVoiceAttempts = 0;
  await req.user.save();
  log(req.user._id, 'voice_enrolled', {}, req);
  res.json({ success: true, message: 'Voice ID saved' });
});

const verifyVoice = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+voiceProfile');
  if (!user.voiceEnrolled || !user.voiceProfile) {
    return res.status(400).json({ success: false, message: 'Voice ID not enrolled yet' });
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    return res.status(423).json({ success: false, message: 'Too many failed attempts. Try again shortly.', lockedUntil: user.lockedUntil });
  }

  const { fingerprint } = req.body;
  const score = cosineSim(fingerprint, user.voiceProfile);
  const matched = score >= VOICE_MATCH_THRESHOLD;

  if (matched) {
    user.failedVoiceAttempts = 0;
    await user.save();
    log(user._id, 'voice_auth_success', { score }, req);
    return res.json({ success: true, matched: true, score });
  }

  user.failedVoiceAttempts += 1;
  if (user.failedVoiceAttempts >= MAX_FAILED_ATTEMPTS) {
    user.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
    user.failedVoiceAttempts = 0;
  }
  await user.save();
  log(user._id, 'voice_auth_fail', { score }, req);
  return res.json({ success: true, matched: false, score, attemptsRemaining: Math.max(0, MAX_FAILED_ATTEMPTS - user.failedVoiceAttempts) });
});

// ---------------- Spoken PIN setup + verification ----------------

const setPin = asyncHandler(async (req, res) => {
  const { pin } = req.body; // 4 digit string, validated upstream
  const pinHash = await hashPassword(pin);
  req.user.pinHash = pinHash;
  req.user.pinSet = true;
  req.user.failedPinAttempts = 0;
  await req.user.save();
  log(req.user._id, 'pin_set', {}, req);
  res.json({ success: true, message: 'PIN saved' });
});

const verifyPin = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+pinHash');
  if (!user.pinSet || !user.pinHash) {
    return res.status(400).json({ success: false, message: 'PIN not set yet' });
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    return res.status(423).json({ success: false, message: 'Too many failed attempts. Try again shortly.', lockedUntil: user.lockedUntil });
  }

  const { pin } = req.body;
  const matched = pin && pin.length === 4 && (await bcrypt.compare(pin, user.pinHash));

  if (matched) {
    user.failedPinAttempts = 0;
    await user.save();
    log(user._id, 'pin_auth_success', {}, req);
    return res.json({ success: true, matched: true });
  }

  user.failedPinAttempts += 1;
  if (user.failedPinAttempts >= MAX_FAILED_ATTEMPTS) {
    user.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
    user.failedPinAttempts = 0;
  }
  await user.save();
  log(user._id, 'pin_auth_fail', {}, req);
  return res.json({ success: true, matched: false, attemptsRemaining: Math.max(0, MAX_FAILED_ATTEMPTS - user.failedPinAttempts) });
});

const resetDemo = asyncHandler(async (req, res) => {
  req.user.voiceProfile = null;
  req.user.voiceEnrolled = false;
  req.user.pinHash = null;
  req.user.pinSet = false;
  req.user.failedVoiceAttempts = 0;
  req.user.failedPinAttempts = 0;
  req.user.lockedUntil = null;
  await req.user.save();
  log(req.user._id, 'reset_demo', {}, req);
  res.json({ success: true, message: 'Voice ID and PIN cleared' });
});

module.exports = {
  signup, login, demoLogin, me, logout,
  enrollVoice, verifyVoice, setPin, verifyPin, resetDemo,
};
