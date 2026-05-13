/**
 * SeedPair Schema
 * ===============
 * Stores server seed pairs for provably fair verification.
 * Each user has an active pair. On seed rotation, old pairs are archived.
 */
const mongoose = require('mongoose');
const crypto = require('crypto');

const seedPairSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  serverSeed: { type: String, required: true },
  serverSeedHash: { type: String, required: true }, // SHA256 of serverSeed
  clientSeed: { type: String, required: true },
  nonce: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
  // Revealed when user rotates seeds
  revealed: { type: Boolean, default: false },
}, { timestamps: true });

// Auto-hash server seed before save
seedPairSchema.pre('save', function (next) {
  if (this.isModified('serverSeed')) {
    this.serverSeedHash = crypto.createHash('sha256').update(this.serverSeed).digest('hex');
  }
  next();
});

module.exports = mongoose.model('SeedPair', seedPairSchema);
