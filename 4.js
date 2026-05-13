/**
 * NovaCasino Backend Server
 * ========================
 * Express + Socket.io + MongoDB
 * Entry point: initializes DB, HTTP server, and WebSocket layer
 */

require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const connectDB = require('./config/database');
const initSocket = require('./socket');

// ── Route Imports ──────────────────────────────────────────────
const authRoutes = require('./routes/auth');
const walletRoutes = require('./routes/wallet');
const gameRoutes = require('./routes/games');
const adminRoutes = require('./routes/admin');
const leaderboardRoutes = require('./routes/leaderboard');
const fairRoutes = require('./routes/provablyFair');

const app = express();
const httpServer = http.createServer(app);

// ── Database Connection ────────────────────────────────────────
connectDB();

// ── Middleware ─────────────────────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Global rate limiter - 200 req/min per IP
const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  message: { error: 'Too many requests, please slow down.' },
});
app.use('/api/', limiter);

// ── Routes ─────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/games', gameRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/fair', fairRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: Date.now(), env: process.env.NODE_ENV });
});

// ── Global Error Handler ───────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[ERROR]', err.message);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
});

// ── Socket.io ─────────────────────────────────────────────────
initSocket(httpServer);

// ── Start ──────────────────────────────────────────────────────
const PORT = process.env.PORT || 4000;
httpServer.listen(PORT, () => {
  console.log(`\n🎰  NovaCasino Backend running on port ${PORT}`);
  console.log(`🌐  CORS allowed from: ${process.env.FRONTEND_URL}`);
  console.log(`📦  Environment: ${process.env.NODE_ENV}\n`);
});
