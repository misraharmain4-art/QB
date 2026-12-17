const crypto = require('crypto');
const { pool } = require('../config/database');
const logger = require('../utils/logger');

function computeTier(lifetimePoints) {
  if (lifetimePoints >= 5000) return 'Neighborhood Champion';
  if (lifetimePoints >= 2000) return 'Gold';
  if (lifetimePoints >= 500) return 'Silver';
  return 'Bronze';
}

class RewardService {
  static async ensureAccount(userId, conn = pool) {
    const [rows] = await conn.query('SELECT * FROM reward_accounts WHERE user_id = ? LIMIT 1', [userId]);
    if (rows[0]) return rows[0];
    const code = `QB${userId}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    await conn.execute(
      `INSERT IGNORE INTO reward_accounts (user_id, points_balance, lifetime_points, cashback_balance, tier, referral_code)
       VALUES (?, 0, 0, 0.00, 'Bronze', ?)`,
      [userId, code]
    );
    const [created] = await conn.query('SELECT * FROM reward_accounts WHERE user_id = ? LIMIT 1', [userId]);
    return created[0];
  }

  /**
   * Idempotently credit points / cashback to a user (customer, shopkeeper, delivery_partner).
   */
  static async creditReward({
    userId,
    role,
    txType,
    pointsDelta = 0,
    amountDelta = 0,
    referenceId,
    description,
  }) {
    if (!userId || !referenceId) return { credited: false };
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await this.ensureAccount(userId, conn);

      const [ins] = await conn.execute(
        `INSERT IGNORE INTO reward_transactions
           (user_id, role, tx_type, points_delta, amount_delta, reference_id, description)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [userId, role || 'customer', txType, pointsDelta, amountDelta, referenceId, description]
      );
      if (ins.affectedRows === 0) {
        await conn.rollback();
        return { credited: false, duplicate: true };
      }

      const [[acc]] = await conn.query('SELECT * FROM reward_accounts WHERE user_id = ? FOR UPDATE', [userId]);
      const nextPoints = Math.max(0, Number(acc.points_balance) + Number(pointsDelta));
      const nextLifetime = Math.max(0, Number(acc.lifetime_points) + Math.max(0, Number(pointsDelta)));
      const nextCashback = Math.max(0, Number(acc.cashback_balance) + Number(amountDelta));
      const nextTier = computeTier(nextLifetime);

      await conn.execute(
        `UPDATE reward_accounts
         SET points_balance = ?, lifetime_points = ?, cashback_balance = ?, tier = ?, updated_at = NOW()
         WHERE user_id = ?`,
        [nextPoints, nextLifetime, nextCashback.toFixed(2), nextTier, userId]
      );
      await conn.commit();
      return { credited: true, points_balance: nextPoints, tier: nextTier };
    } catch (err) {
      await conn.rollback();
      logger.warn('RewardService.creditReward skipped:', err.message);
      return { credited: false };
    } finally {
      conn.release();
    }
  }

  static async redeemPoints(userId, role, pointsToRedeem) {
    const pts = parseInt(pointsToRedeem, 10);
    if (!Number.isFinite(pts) || pts < 50) {
      throw Object.assign(new Error('Minimum 50 points required to redeem'), { statusCode: 400 });
    }
    const cashbackValue = parseFloat((pts * 0.25).toFixed(2)); // 100 pts = ₹25
    const refId = `REDEEM-${userId}-${Date.now()}`;

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await this.ensureAccount(userId, conn);
      const [[acc]] = await conn.query('SELECT * FROM reward_accounts WHERE user_id = ? FOR UPDATE', [userId]);
      if (acc.points_balance < pts) {
        throw Object.assign(new Error('Insufficient reward points'), { statusCode: 400 });
      }
      await conn.execute(
        `INSERT INTO reward_transactions (user_id, role, tx_type, points_delta, amount_delta, reference_id, description)
         VALUES (?, ?, 'redeem', ?, ?, ?, ?)`,
        [userId, role, -pts, cashbackValue, refId, `Redeemed ${pts} pts for ₹${cashbackValue} wallet credit`]
      );
      await conn.execute(
        `UPDATE reward_accounts SET points_balance = points_balance - ?, cashback_balance = cashback_balance + ?, updated_at = NOW()
         WHERE user_id = ?`,
        [pts, cashbackValue, userId]
      );
      await conn.commit();
      return { redeemed_points: pts, cashback_credited: cashbackValue };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }
}

module.exports = RewardService;
