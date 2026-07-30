const Wallet = require('../models/Wallet');
const Transaction = require('../models/Transaction');
const { formatTxnTime } = require('../helpers/timeFormat');

async function getWalletSummary(userId) {
  const wallet = await Wallet.findOne({ user: userId });
  const recentTxns = await Transaction.find({ user: userId }).sort({ createdAt: -1 }).limit(6);
  return {
    balance: wallet.balance,
    accountLabel: wallet.accountLabel,
    accountMasked: wallet.accountMasked,
    contacts: wallet.contacts,
    recentTransactions: recentTxns.map((t) => ({
      name: t.name,
      amount: t.amount,
      type: t.type,
      time: formatTxnTime(t.createdAt),
      txnId: t.txnId,
    })),
  };
}

module.exports = { getWalletSummary };
