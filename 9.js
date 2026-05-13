/**
 * Bet Schema
 * ==========
 * Every placed wager is stored here for provably-fair verification,
 * leaderboards, and admin analytics.
 */
const mongoose = require('mongoose');

const betSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  username: { type: String },   // denormalized for feed performance

  // ── Game info ──
  game: { type: String, required: true }, // e.g. 'crash', 'dice', 'blackjack'
  betAmount: { type: Number, required: true },
  multiplier: { type: Number, default: 0 },
  payout: { type: Number, default: 0 },
  profit: { type: Number, default: 0 },   // payout - betAmount (negative = loss)
  outcome: {
    type: String,
    enum: ['win', 'loss', 'push', 'pending'],
    default: 'pending',
  },

  // ── Game-specific result data (flexible) ──
  gameData: { type: mongoose.Schema.Types.Mixed, default: {} },

  // ── Provably Fair ──
  serverSeedHash: { type: String },   // shown to user BEFORE bet
  serverSeed: { type: String },       // revealed AFTER bet
  clientSeed: { type: String },
  nonce: { type: Number },
  verificationString: { type: String }, // HMAC result used to generate outcome

  // ── Meta ──
  currency: { type: String, default: 'NC' },
}, { timestamps: true });

// Index for leaderboard & history queries
betSchema.index({ user: 1, createdAt: -1 });
betSchema.index({ game: 1, createdAt: -1 });
betSchema.index({ profit: -1 }); // leaderboard: biggest wins

module.exports = mongoose.model('Bet', betSchema);
