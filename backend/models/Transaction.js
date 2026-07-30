const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    txnId: { type: String, required: true, unique: true },
    name: { type: String, required: true }, // counterparty label, e.g. "Priya" or "Salary Credit"
    contactKey: { type: String, default: null },
    amount: { type: Number, required: true, min: 0.01 },
    type: { type: String, enum: ['debit', 'credit'], required: true },
    status: { type: String, enum: ['success', 'failed', 'pending'], default: 'success' },
    balanceAfter: { type: Number, required: true },
    channel: { type: String, default: 'voice' }, // voice | text | system
  },
  { timestamps: true }
);

transactionSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Transaction', transactionSchema);
