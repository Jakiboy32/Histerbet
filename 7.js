/**
 * Wallet Schema
 * =============
 * Each user has one wallet. Balance in demo coins (NC = NovaCoin).
 */
const mongoose = require('mongoose');

const walletSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
  },
  balance: {
    type: Number,
    default: parseFloat(process.env.STARTING_BALANCE) || 1000,
    min: 0,
  },
  // Locked funds (e.g. in-progress PvP games)
  lockedBalance: { type: Number, default: 0 },
  currency: { type: String, default: 'NC' }, // NovaCoin
}, { timestamps: true });

// Available balance helper
walletSchema.virtual('available').get(function () {
  return Math.max(0, this.balance - this.lockedBalance);
});

module.exports = mongoose.model('Wallet', walletSchema);
