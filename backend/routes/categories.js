const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM categories WHERE is_active = 1 ORDER BY display_order ASC, name ASC'
    );
    return successResponse(res, rows, 'Categories retrieved');
  } catch (err) {
    logger.error('Get categories error:', err);
    return errorResponse(res, err.message, 500);
  }
});

module.exports = router;
