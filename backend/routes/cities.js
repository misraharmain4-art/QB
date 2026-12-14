const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM cities ORDER BY city_id ASC');
    return successResponse(res, rows, 'Cities retrieved');
  } catch (err) {
    logger.error('Get cities error:', err);
    return errorResponse(res, err.message, 500);
  }
});

router.patch('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!['active', 'inactive'].includes(status)) {
      return errorResponse(res, 'Status must be active or inactive', 400);
    }
    await pool.execute('UPDATE cities SET status = ?, updated_at = NOW() WHERE city_id = ?', [status, id]);
    const [rows] = await pool.execute('SELECT * FROM cities WHERE city_id = ?', [id]);
    if (!rows[0]) return errorResponse(res, 'City not found', 404);
    return successResponse(res, rows[0], 'City updated');
  } catch (err) {
    logger.error('Update city error:', err);
    return errorResponse(res, err.message, 500);
  }
});

module.exports = router;
