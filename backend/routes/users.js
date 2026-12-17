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

// ── Wishlist ─────────────────────────────────────────────────────────────────
router.get('/wishlist', authenticate, async (req, res) => {
  try {
    const [items] = await pool.execute(
      `SELECT w.*, p.name, p.brand, p.unit, p.image_url, s.store_name,
              (SELECT si.price FROM store_inventory si WHERE si.product_id = p.product_id AND si.is_listed = 1 ORDER BY si.price ASC LIMIT 1) AS best_price
       FROM wishlists w
       JOIN products p ON p.product_id = w.product_id
       LEFT JOIN stores s ON s.store_id = w.store_id
       WHERE w.customer_id = ?
       ORDER BY w.created_at DESC`,
      [req.user.user_id]
    );
    return successResponse(res, { items }, 'Wishlist retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.post('/wishlist', authenticate, async (req, res) => {
  try {
    const { product_id, store_id } = req.body;
    if (!product_id) return errorResponse(res, 'product_id is required', 400);
    await pool.execute('INSERT IGNORE INTO wishlists (customer_id, product_id, store_id) VALUES (?, ?, ?)', [
      req.user.user_id,
      product_id,
      store_id || null,
    ]);
    return successResponse(res, null, 'Added to wishlist', 201);
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.delete('/wishlist/:productId', authenticate, async (req, res) => {
  try {
    await pool.execute('DELETE FROM wishlists WHERE customer_id = ? AND product_id = ?', [req.user.user_id, req.params.productId]);
    return successResponse(res, null, 'Removed from wishlist');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

// ── Notifications & Preferences ──────────────────────────────────────────────
router.get('/notifications', authenticate, async (req, res) => {
  try {
    const [notifications] = await pool.execute(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30',
      [req.user.user_id]
    );
    return successResponse(res, { notifications }, 'Notifications retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.put('/notifications/prefs', authenticate, async (req, res) => {
  try {
    await pool.execute('UPDATE users SET notification_prefs = ? WHERE user_id = ?', [
      JSON.stringify(req.body || {}),
      req.user.user_id,
    ]);
    return successResponse(res, req.body, 'Notification preferences saved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

// ── Quality Guarantee Complaints ─────────────────────────────────────────────
router.get('/complaints', authenticate, async (req, res) => {
  try {
    const [complaints] = await pool.execute(
      'SELECT * FROM complaints WHERE reporter_user_id = ? ORDER BY created_at DESC LIMIT 30',
      [req.user.user_id]
    );
    return successResponse(res, { complaints }, 'Complaints retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.post('/complaints', authenticate, async (req, res) => {
  try {
    const { order_id, order_item_id, complaint_type = 'quality', description, photo_url } = req.body;
    if (!order_id || !description?.trim()) return errorResponse(res, 'order_id and description are required', 400);
    const [ins] = await pool.execute(
      `INSERT INTO complaints (order_id, reporter_user_id, target_user_id, complaint_type, description, photo_url, order_item_id, status)
       VALUES (?, ?, NULL, ?, ?, ?, ?, 'open')`,
      [order_id, req.user.user_id, complaint_type, description.trim(), photo_url || null, order_item_id || null]
    );
    return successResponse(res, { complaint_id: ins.insertId }, 'Complaint filed', 201);
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

module.exports = router;
