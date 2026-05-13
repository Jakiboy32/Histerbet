/**
 * Auth Routes
 * ===========
 * POST /api/auth/register
 * POST /api/auth/login
 * GET  /api/auth/me
 * POST /api/auth/seed/rotate  - rotate provably fair seeds
 */
const router = require('express').Router();
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Wallet = require('../models/Wallet');
const SeedPair = require('../models/SeedPair');
const { protect } = require('../middleware/auth');
const { generateServerSeed } = require('../utils/provablyFair');

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

// ── Register ──────────────────────────────────────────────────
router.post('/register', [
  body('username').trim().isLength({ min: 3, max: 20 }).withMessage('Username 3-20 chars'),
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6 }).withMessage('Password min 6 chars'),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { username, email, password } = req.body;

  try {
    const exists = await User.findOne({ $or: [{ email }, { username }] });
    if (exists) return res.status(409).json({ error: 'Username or email already in use' });

    const user = await User.create({ username, email, password });

    // Create wallet with starting balance
    await Wallet.create({ user: user._id });

    // Create initial seed pair
    const serverSeed = generateServerSeed();
    await SeedPair.create({
      user: user._id,
      serverSeed,
      clientSeed: user.clientSeed,
    });

    const token = signToken(user._id);
    res.status(201).json({ token, user: { id: user._id, username, email, role: user.role } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Login ─────────────────────────────────────────────────────
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    if (user.isBanned) return res.status(403).json({ error: 'Account banned' });

    user.lastSeen = Date.now();
    await user.save();

    const token = signToken(user._id);
    res.json({ token, user: { id: user._id, username: user.username, email: user.email, role: user.role, vipTier: user.vipTier } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Get current user ──────────────────────────────────────────
router.get('/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const wallet = await Wallet.findOne({ user: req.user._id });
    const activeSeed = await SeedPair.findOne({ user: req.user._id, active: true });

    res.json({
      user,
      balance: wallet?.balance ?? 0,
      seeds: {
        serverSeedHash: activeSeed?.serverSeedHash,
        clientSeed: activeSeed?.clientSeed,
        nonce: activeSeed?.nonce,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Rotate Seeds ──────────────────────────────────────────────
router.post('/seed/rotate', protect, async (req, res) => {
  try {
    const { clientSeed } = req.body;

    // Reveal and deactivate old seed
    const old = await SeedPair.findOne({ user: req.user._id, active: true });
    if (old) {
      old.active = false;
      old.revealed = true;
      await old.save();
    }

    // Create new seed pair
    const newServerSeed = generateServerSeed();
    const newClientSeed = clientSeed || Math.random().toString(36).substring(2, 15);
    const pair = await SeedPair.create({
      user: req.user._id,
      serverSeed: newServerSeed,
      clientSeed: newClientSeed,
    });

    res.json({
      message: 'Seeds rotated',
      revealed: { serverSeed: old?.serverSeed, serverSeedHash: old?.serverSeedHash },
      new: { serverSeedHash: pair.serverSeedHash, clientSeed: pair.clientSeed, nonce: 0 },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Update client seed ────────────────────────────────────────
router.post('/seed/client', protect, async (req, res) => {
  try {
    const { clientSeed } = req.body;
    if (!clientSeed || clientSeed.length < 1) return res.status(400).json({ error: 'Invalid client seed' });

    const pair = await SeedPair.findOne({ user: req.user._id, active: true });
    if (!pair) return res.status(404).json({ error: 'No active seed pair' });

    pair.clientSeed = clientSeed;
    await pair.save();

    res.json({ message: 'Client seed updated', clientSeed });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
