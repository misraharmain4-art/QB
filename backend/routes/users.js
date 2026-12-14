const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const UserModel = require('../models/UserModel');
const { authenticate } = require('../middleware/auth');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

async function getUserWithProfile(userId) {
  const user = await UserModel.findById(userId);
  if (!user) return null;

  let phone = null;
  if (user.role === 'customer') {
    const [rows] = await pool.execute('SELECT * FROM customer_profiles WHERE user_id = ? LIMIT 1', [userId]);
    user.customer_profile = rows[0] || null;
    phone = rows[0]?.phone || null;
  } else if (user.role === 'shopkeeper') {
    const [rows] = await pool.execute('SELECT * FROM shopkeeper_profiles WHERE user_id = ? LIMIT 1', [userId]);
    user.shopkeeper_profile = rows[0] || null;
    phone = rows[0]?.phone || null;
  } else if (user.role === 'delivery_partner') {
    const [rows] = await pool.execute('SELECT * FROM delivery_partner_profiles WHERE user_id = ? LIMIT 1', [userId]);
    user.delivery_partner_profile = rows[0] || null;
    phone = rows[0]?.phone || null;
  }
  user.phone = phone;
  return user;
}

router.get('/profile', authenticate, async (req, res) => {
  try {
    const user = await getUserWithProfile(req.user.user_id);
    if (!user) return errorResponse(res, 'User not found', 404);
    return successResponse(res, user, 'Profile retrieved');
  } catch (err) {
    logger.error('Get user profile error:', err);
    return errorResponse(res, err.message, 500);
  }
});

router.put('/profile', authenticate, async (req, res) => {
  try {
    const userId = req.user.user_id;
    const { name, full_name, phone, avatar_url } = req.body;

    await UserModel.updateProfile(userId, {
      name: (name || full_name || null),
      avatarUrl: avatar_url || null,
    });

    if (phone !== undefined) {
      const tableMap = {
        customer: 'customer_profiles',
        shopkeeper: 'shopkeeper_profiles',
        delivery_partner: 'delivery_partner_profiles',
      };
      const table = tableMap[req.user.role];
      if (table) {
        await pool.execute(
          `INSERT INTO ${table} (user_id, phone) VALUES (?, ?)
           ON DUPLICATE KEY UPDATE phone = VALUES(phone)`,
          [userId, phone || null]
        );
      }
    }

    const updated = await getUserWithProfile(userId);
    return successResponse(res, updated, 'Profile updated');
  } catch (err) {
    logger.error('Update user profile error:', err);
    return errorResponse(res, err.message, 500);
  }
});

module.exports = router;
