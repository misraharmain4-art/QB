const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const RewardService = require('../services/RewardService');
const { authenticate } = require('../middleware/auth');
const { successResponse, errorResponse } = require('../utils/apiResponse');

router.use(authenticate);

router.get('/me', async (req, res) => {
  try {
    const account = await RewardService.ensureAccount(req.user.user_id);
    const [transactions] = await pool.execute(
      'SELECT * FROM reward_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 30',
      [req.user.user_id]
    );
    return successResponse(res, { account, transactions }, 'Reward account retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.post('/redeem', async (req, res) => {
  try {
    const result = await RewardService.redeemPoints(req.user.user_id, req.user.role, req.body.points);
    return successResponse(res, result, 'Reward points redeemed');
  } catch (err) {
    return errorResponse(res, err.message, err.statusCode || 500);
  }
});

module.exports = router;
