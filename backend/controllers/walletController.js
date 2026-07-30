const asyncHandler = require('../utils/asyncHandler');
const { getWalletSummary } = require('../services/walletService');

const getWallet = asyncHandler(async (req, res) => {
  const summary = await getWalletSummary(req.user._id);
  res.json({ success: true, wallet: summary });
});

module.exports = { getWallet };
