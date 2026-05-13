/**
 * Provably Fair Utility
 * =====================
 * All game randomness flows through here.
 *
 * Algorithm:
 *   HMAC-SHA256(serverSeed, clientSeed:nonce)
 *   → 64-char hex string
 *   → Convert 4-byte chunks to floats in [0,1)
 *   → Use float(s) to derive game outcome
 *
 * Users can verify any bet by:
 *   1. Knowing serverSeed (revealed post-rotation)
 *   2. Knowing clientSeed (they set it)
 *   3. Knowing nonce (shown on every bet)
 */
const crypto = require('crypto');

/**
 * Generate HMAC-SHA256 hash
 * @param {string} serverSeed
 * @param {string} clientSeed
 * @param {number} nonce
 * @returns {string} 64-char hex
 */
const generateHash = (serverSeed, clientSeed, nonce) => {
  const message = `${clientSeed}:${nonce}`;
  return crypto.createHmac('sha256', serverSeed).update(message).digest('hex');
};

/**
 * Convert hex hash to array of floats in [0, 1)
 * Each float uses 4 bytes (8 hex chars) of the hash
 * @param {string} hash 64-char hex
 * @param {number} count how many floats to extract
 * @returns {number[]}
 */
const hashToFloats = (hash, count = 1) => {
  const floats = [];
  for (let i = 0; i < count; i++) {
    const chunk = hash.slice(i * 8, i * 8 + 8); // 4 bytes = 8 hex chars
    const int = parseInt(chunk, 16);
    floats.push(int / 0x100000000); // divide by 2^32
  }
  return floats;
};

/**
 * Get a single float from seeds
 */
const getFloat = (serverSeed, clientSeed, nonce) => {
  const hash = generateHash(serverSeed, clientSeed, nonce);
  return hashToFloats(hash, 1)[0];
};

/**
 * Get multiple floats (e.g. for multi-card games)
 */
const getFloats = (serverSeed, clientSeed, nonce, count) => {
  const hash = generateHash(serverSeed, clientSeed, nonce);
  return hashToFloats(hash, count);
};

/**
 * Crash game multiplier formula
 * Formula: floor((100 * e) / (1 - float)) / 100
 * where e = house edge (e.g. 0.99 for 1% edge)
 * Returns minimum 1.00x
 */
const getCrashMultiplier = (serverSeed, clientSeed, nonce) => {
  const hash = generateHash(serverSeed, clientSeed, nonce);

  // Use first 8 chars as crash seed
  const seed = parseInt(hash.slice(0, 8), 16);

  // Bust (instant crash) happens ~1% of the time at exactly 1.00x
  if (seed % 100 === 0) return 1.0;

  const houseEdge = 1 - parseFloat(process.env.HOUSE_EDGE || 0.01);
  const float = seed / 0x100000000;
  const raw = Math.floor((100 * houseEdge) / (1 - float)) / 100;
  return Math.max(1.0, raw);
};

/**
 * Dice roll: 0-100 float scaled to 0-100
 */
const getDiceRoll = (serverSeed, clientSeed, nonce) => {
  const float = getFloat(serverSeed, clientSeed, nonce);
  return parseFloat((float * 100).toFixed(2));
};

/**
 * Card deck shuffle using Knuth-Yates with provably fair floats
 * @returns {number[]} shuffled deck indices 0-51
 */
const getShuffledDeck = (serverSeed, clientSeed, nonce) => {
  // Need up to 52 floats - generate multiple hashes with nonce offsets
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) {
    const hash = generateHash(serverSeed, clientSeed, nonce * 100 + i);
    const float = hashToFloats(hash, 1)[0];
    const j = Math.floor(float * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
};

/**
 * Mines: get set of mine positions on a 5x5 grid
 */
const getMinePositions = (serverSeed, clientSeed, nonce, mineCount) => {
  const positions = new Set();
  let attempt = 0;
  while (positions.size < mineCount) {
    const hash = generateHash(serverSeed, clientSeed, nonce * 1000 + attempt);
    const float = hashToFloats(hash, 1)[0];
    positions.add(Math.floor(float * 25));
    attempt++;
  }
  return Array.from(positions);
};

/**
 * Plinko: generates ball path (L/R at each peg row)
 */
const getPlinkoPath = (serverSeed, clientSeed, nonce, rows = 16) => {
  const hash = generateHash(serverSeed, clientSeed, nonce);
  const floats = hashToFloats(hash, Math.min(rows, 8));
  const path = [];
  for (let i = 0; i < rows; i++) {
    const float = floats[i % 8] ?? Math.random();
    path.push(float > 0.5 ? 'R' : 'L');
  }
  return path;
};

/**
 * SHA256 hash utility (for hashing server seeds)
 */
const sha256 = (input) => crypto.createHash('sha256').update(input).digest('hex');

/**
 * Generate a fresh random server seed
 */
const generateServerSeed = () => crypto.randomBytes(32).toString('hex');

module.exports = {
  generateHash,
  hashToFloats,
  getFloat,
  getFloats,
  getCrashMultiplier,
  getDiceRoll,
  getShuffledDeck,
  getMinePositions,
  getPlinkoPath,
  sha256,
  generateServerSeed,
};
