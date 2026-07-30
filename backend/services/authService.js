const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Wallet = require('../models/Wallet');
const Session = require('../models/Session');
const generateToken = require('../utils/generateToken');

const DEFAULT_CONTACTS = [
  { key: 'priya', label: 'Priya', sub: 'Contact', defaultAmount: null },
  { key: 'rahul', label: 'Rahul', sub: 'Contact', defaultAmount: null },
  { key: 'ma', label: 'Ma', sub: 'Contact', defaultAmount: null },
  { key: 'mom', label: 'Ma', sub: 'Contact', defaultAmount: null },
  { key: 'landlord', label: 'Landlord', sub: 'Rent · ₹12,000', defaultAmount: 12000 },
  { key: 'electricity', label: 'Electricity Board', sub: 'Bill · ₹1,240', defaultAmount: 1240 },
  { key: 'netflix', label: 'Netflix', sub: 'Bill · ₹649', defaultAmount: 649 },
];

const DEFAULT_TRANSACTIONS = [
  { name: 'Rahul', amount: 1200, type: 'debit', daysAgo: 1 },
  { name: 'Salary Credit', amount: 52000, type: 'credit', daysAgo: 26 },
  { name: 'Netflix', amount: 649, type: 'debit', daysAgo: 28 },
];

// Creates the wallet + seed contacts/transactions for a brand new user (mirrors the
// original frontend's hardcoded demo state in js/01-state.js).
async function provisionWallet(userId) {
  const wallet = await Wallet.create({
    user: userId,
    balance: 25430.0,
    accountLabel: 'Vaultline Wallet',
    accountMasked: '•• 4471',
    contacts: DEFAULT_CONTACTS,
  });
  return wallet;
}

async function seedDemoTransactions(userId) {
  const Transaction = require('../models/Transaction');
  const generateTxnId = require('../utils/txnId');
  const docs = DEFAULT_TRANSACTIONS.map((t) => {
    const d = new Date();
    d.setDate(d.getDate() - t.daysAgo);
    return {
      user: userId,
      txnId: generateTxnId(),
      name: t.name,
      amount: t.amount,
      type: t.type,
      status: 'success',
      balanceAfter: 0, // historical seed rows; not used for balance recompute
      channel: 'system',
      createdAt: d,
      updatedAt: d,
    };
  });
  await Transaction.insertMany(docs);
}

async function issueSession(user, req) {
  const { token, jti, expiresAt } = generateToken(user._id);
  await Session.create({
    user: user._id,
    tokenId: jti,
    userAgent: req.headers['user-agent'] || '',
    ip: req.ip,
    expiresAt,
  });
  return token;
}

async function findOrCreateDemoUser(deviceId) {
  let user = await User.findOne({ deviceId });
  let created = false;
  if (!user) {
    user = await User.create({ deviceId, displayName: 'Vaultline User' });
    await provisionWallet(user._id);
    await seedDemoTransactions(user._id);
    created = true;
  }
  return { user, created };
}

async function hashPassword(plain) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plain, salt);
}

module.exports = {
  provisionWallet,
  seedDemoTransactions,
  issueSession,
  findOrCreateDemoUser,
  hashPassword,
};
