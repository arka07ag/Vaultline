const mongoose = require('mongoose');

const contactSchema = new mongoose.Schema(
  {
    key: { type: String, required: true }, // e.g. "priya" - matched against spoken transcript
    label: { type: String, required: true }, // e.g. "Priya"
    sub: { type: String, default: 'Contact' },
    defaultAmount: { type: Number, default: null },
  },
  { _id: false }
);

const walletSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    balance: { type: Number, required: true, default: 25430.0, min: 0 },
    accountLabel: { type: String, default: 'Vaultline Wallet' },
    accountMasked: { type: String, default: '•• 4471' },
    contacts: { type: [contactSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Wallet', walletSchema);
