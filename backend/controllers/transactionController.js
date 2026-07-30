const asyncHandler = require('../utils/asyncHandler');
const Wallet = require('../models/Wallet');
const ActivityLog = require('../models/ActivityLog');
const { transferToContact, getHistory, InsufficientBalanceError } = require('../services/transactionService');
const { formatTxnTime } = require('../helpers/timeFormat');

const getTransactions = asyncHandler(async (req, res) => {
  const txns = await getHistory(req.user._id, Number(req.query.limit) || 20);
  res.json({
    success: true,
    transactions: txns.map((t) => ({
      name: t.name, amount: t.amount, type: t.type, time: formatTxnTime(t.createdAt), txnId: t.txnId,
    })),
  });
});

const transfer = asyncHandler(async (req, res) => {
  const { contactKey, amount } = req.body;

  const wallet = await Wallet.findOne({ user: req.user._id });
  const contact = wallet.contacts.find((c) => c.key === contactKey);
  if (!contact) {
    return res.status(404).json({ success: false, message: 'Unknown contact' });
  }

  try {
    const { balance, transaction } = await transferToContact(req.user._id, {
      contactKey: contact.key,
      label: contact.label,
      amount,
      channel: req.body.channel || 'voice',
    });
    ActivityLog.create({ user: req.user._id, action: 'transfer_success', meta: { amount, contactKey, txnId: transaction.txnId }, ip: req.ip }).catch(() => {});
    return res.json({
      success: true,
      balance,
      transaction: { name: transaction.name, amount: transaction.amount, type: transaction.type, time: 'Just now', txnId: transaction.txnId },
    });
  } catch (err) {
    if (err instanceof InsufficientBalanceError) {
      ActivityLog.create({ user: req.user._id, action: 'transfer_failed', meta: { amount, contactKey, reason: 'insufficient_balance' }, ip: req.ip }).catch(() => {});
      return res.status(400).json({ success: false, message: 'Insufficient balance', available: err.available });
    }
    throw err;
  }
});

module.exports = { getTransactions, transfer };
