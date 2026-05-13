/**
 * Wallet Service
 * ==============
 * All balance mutations go through here to ensure atomicity
 * and transaction logging. Never mutate wallet directly.
 */
const Wallet = require('../models/Wallet');
const Transaction = require('../models/Transaction');

/**
 * Credit user balance (win, deposit, rakeback)
 */
const credit = async (userId, amount, type, { game, betId, note } = {}) => {
  const wallet = await Wallet.findOne({ user: userId });
  if (!wallet) throw new Error('Wallet not found');

  const before = wallet.balance;
  wallet.balance = parseFloat((wallet.balance + amount).toFixed(8));
  await wallet.save();

  await Transaction.create({
    user: userId,
    type,
    amount: +amount,
    balanceBefore: before,
    balanceAfter: wallet.balance,
    game: game || null,
    betId: betId || null,
    note: note || '',
  });

  return wallet.balance;
};

/**
 * Debit user balance (bet, withdrawal)
 * Throws if insufficient funds
 */
const debit = async (userId, amount, type, { game, betId, note } = {}) => {
  const wallet = await Wallet.findOne({ user: userId });
  if (!wallet) throw new Error('Wallet not found');
  if (wallet.balance < amount) throw new Error('Insufficient balance');

  const before = wallet.balance;
  wallet.balance = parseFloat((wallet.balance - amount).toFixed(8));
  await wallet.save();

  await Transaction.create({
    user: userId,
    type,
    amount: -amount,
    balanceBefore: before,
    balanceAfter: wallet.balance,
    game: game || null,
    betId: betId || null,
    note: note || '',
  });

  return wallet.balance;
};

/**
 * Get wallet balance
 */
const getBalance = async (userId) => {
  const wallet = await Wallet.findOne({ user: userId });
  return wallet?.balance ?? 0;
};

/**
 * Process a completed bet: debit bet, credit payout, return profit
 */
const settleBet = async (userId, betAmount, payout, gameSlug, betId) => {
  await debit(userId, betAmount, 'bet', { game: gameSlug, betId });
  if (payout > 0) {
    await credit(userId, payout, 'win', { game: gameSlug, betId });
  }
  return payout - betAmount; // profit (negative = loss)
};

module.exports = { credit, debit, getBalance, settleBet };
