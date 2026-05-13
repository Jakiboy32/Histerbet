/**
 * XP & Stats Service
 * ==================
 * Awards XP per wager (1 XP per 1 NC wagered) and
 * calculates rakeback (0.1% of all wagered).
 */
const User = require('../models/User');

/**
 * Called after every settled bet
 * @param {string} userId
 * @param {number} wagered  - bet amount
 * @param {number} profit   - net profit (negative = loss)
 */
const recordBetStats = async (userId, wagered, profit) => {
  const user = await User.findById(userId);
  if (!user) return;

  // XP: 1 per NC wagered
  const xpGained = Math.floor(wagered);

  user.xp += xpGained;
  user.stats.totalWagered += wagered;
  user.stats.totalBets += 1;

  if (profit > 0) {
    user.stats.totalWon += profit;
    if (profit > user.stats.biggestWin) user.stats.biggestWin = profit;
  }

  // Rakeback accrual: 0.1% of wagered
  const rakeback = wagered * 0.001;
  user.rakebackEarned += rakeback;

  user.updateVIP();
  await user.save();
};

module.exports = { recordBetStats };
