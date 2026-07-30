const Wallet = require('../models/Wallet');
const Transaction = require('../models/Transaction');
const generateTxnId = require('../utils/txnId');

class InsufficientBalanceError extends Error {
  constructor(available) {
    super('Insufficient balance');
    this.statusCode = 400;
    this.available = available;
  }
}

// Executes a debit transfer to a contact. Not truly atomic across two documents without
// a replica-set transaction, but sequential balance-check + save is sufficient for this
// single-writer hackathon prototype (fake payment simulation, no external settlement).
async function transferToContact(userId, { contactKey, label, amount, channel = 'voice' }) {
  const wallet = await Wallet.findOne({ user: userId });
  if (amount > wallet.balance) {
    throw new InsufficientBalanceError(wallet.balance);
  }

  wallet.balance -= amount;
  await wallet.save();

  const txn = await Transaction.create({
    user: userId,
    txnId: generateTxnId(),
    name: label,
    contactKey: contactKey || null,
    amount,
    type: 'debit',
    status: 'success',
    balanceAfter: wallet.balance,
    channel,
  });

  return { balance: wallet.balance, transaction: txn };
}

async function getHistory(userId, limit = 20) {
  return Transaction.find({ user: userId }).sort({ createdAt: -1 }).limit(limit);
}

module.exports = { transferToContact, getHistory, InsufficientBalanceError };
