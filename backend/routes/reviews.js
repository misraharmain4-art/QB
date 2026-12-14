const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

router.get('/product/:productId', async (req, res) => {
  try {
    const { productId } = req.params;
    const limit = Math.min(parseInt(req.query.limit || '10', 10), 50);
    const [reviews] = await pool.execute(
      `SELECT pr.*, u.name AS customer_name
       FROM product_reviews pr
       JOIN users u ON u.user_id = pr.customer_id
       WHERE pr.product_id = ? AND pr.status = 'visible'
       ORDER BY pr.created_at DESC
       LIMIT ${limit}`,
      [productId]
    );
    return successResponse(res, { reviews }, 'Product reviews retrieved');
  } catch (err) {
    logger.error('Get product reviews error:', err);
    return errorResponse(res, err.message, 500);
  }
});

router.get('/store/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;
    const limit = Math.min(parseInt(req.query.limit || '10', 10), 50);
    const [reviews] = await pool.execute(
      `SELECT sr.*, u.name AS customer_name
       FROM store_reviews sr
       JOIN users u ON u.user_id = sr.customer_id
       WHERE sr.store_id = ? AND sr.status = 'visible'
       ORDER BY sr.created_at DESC
       LIMIT ${limit}`,
      [storeId]
    );
    return successResponse(res, { reviews }, 'Store reviews retrieved');
  } catch (err) {
    logger.error('Get store reviews error:', err);
    return errorResponse(res, err.message, 500);
  }
});

router.post('/store', authenticate, authorize('customer'), async (req, res) => {
  try {
    const { order_id, store_id, overall_rating, comment } = req.body;
    if (!store_id || !overall_rating) {
      return errorResponse(res, 'store_id and overall_rating are required', 400);
    }
    await pool.execute(
      `INSERT INTO store_reviews (order_id, customer_id, store_id, overall_rating, comment, status)
       VALUES (?, ?, ?, ?, ?, 'visible')`,
      [order_id || null, req.user.user_id, store_id, overall_rating, comment || null]
    );
    return successResponse(res, null, 'Review submitted', 201);
  } catch (err) {
    logger.error('Create store review error:', err);
    return errorResponse(res, err.message, 500);
  }
});

module.exports = router;
