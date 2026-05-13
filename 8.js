/**
 * Transaction Schema
 * ==================
 * Records every balance movement: deposits, withdrawals, bets, wins.
 */
const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  type: {
    type: String,
    enum: ['deposit', 'withdraw', 'bet', 'win', 'rakeback', 'admin_adjust'],
    required: true,
  },
  amount: { type: Number, required: true },      // positive = credit, negative = debit
  balanceBefore: { type: Number, required: true },
  balanceAfter: { type: Number, required: true },
  game: { type: String, default: null },          // game slug if applicable
  betId: { type: mongoose.Schema.Types.ObjectId, ref: 'Bet', default: null },
  note: { type: String, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('Transaction', transactionSchema);
