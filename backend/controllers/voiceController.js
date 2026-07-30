const asyncHandler = require('../utils/asyncHandler');
const Wallet = require('../models/Wallet');
const VoiceCommand = require('../models/VoiceCommand');
const { parseIntent } = require('../services/voiceService');

// Central Intent Parser endpoint: frontend sends the raw transcript, backend decides
// what it means (balance / history / transfer / cancel / unknown) using the user's
// actual contact list, and logs every command for the activity trail.
const parseCommand = asyncHandler(async (req, res) => {
  const { transcript } = req.body;
  const wallet = await Wallet.findOne({ user: req.user._id });
  const intent = parseIntent(transcript, wallet.contacts);

  await VoiceCommand.create({
    user: req.user._id,
    transcript,
    intentType: intent.type,
    payload: intent,
  });

  res.json({ success: true, intent });
});

const getCommandHistory = asyncHandler(async (req, res) => {
  const commands = await VoiceCommand.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50);
  res.json({ success: true, commands });
});

module.exports = { parseCommand, getCommandHistory };
