/**
 * User Schema
 * ===========
 * Stores account info, XP, VIP tier, and rakeback tracking.
 */
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3,
    maxlength: 20,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  password: {
    type: String,
    required: true,
    minlength: 6,
    select: false, // never returned in queries by default
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user',
  },
  // ── Stats ──
  stats: {
    totalWagered: { type: Number, default: 0 },
    totalWon: { type: Number, default: 0 },
    totalBets: { type: Number, default: 0 },
    biggestWin: { type: Number, default: 0 },
    biggestMultiplier: { type: Number, default: 0 },
  },
  // ── XP & VIP ──
  xp: { type: Number, default: 0 },
  level: { type: Number, default: 1 },
  vipTier: {
    type: String,
    enum: ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Nova'],
    default: 'Bronze',
  },
  // ── Rakeback ──
  rakebackEarned: { type: Number, default: 0 },
  rakebackClaimed: { type: Number, default: 0 },
  // ── Provably Fair seeds ──
  clientSeed: { type: String, default: () => Math.random().toString(36).substring(2, 15) },
  // ── Meta ──
  avatar: { type: String, default: null },
  lastSeen: { type: Date, default: Date.now },
  createdAt: { type: Date, default: Date.now },
  isBanned: { type: Boolean, default: false },
}, { timestamps: true });

// Hash password before save
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Compare password
userSchema.methods.comparePassword = async function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

// Auto-calculate VIP tier from XP
userSchema.methods.updateVIP = function () {
  const xp = this.xp;
  if (xp >= 1000000) this.vipTier = 'Nova';
  else if (xp >= 250000) this.vipTier = 'Diamond';
  else if (xp >= 50000) this.vipTier = 'Platinum';
  else if (xp >= 10000) this.vipTier = 'Gold';
  else if (xp >= 2000) this.vipTier = 'Silver';
  else this.vipTier = 'Bronze';

  this.level = Math.floor(Math.sqrt(xp / 100)) + 1;
};

module.exports = mongoose.model('User', userSchema);
