const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const StoreModel = require('../models/StoreModel');
const OrderModel = require('../models/OrderModel');
const UserModel = require('../models/UserModel');
const OrderService = require('../services/OrderService');
const { authenticate, authorize } = require('../middleware/auth');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

router.use(authenticate, authorize('admin'));

router.get('/dashboard/kpis', async (req, res) => {
  try {
    const [[userCounts]] = await pool.execute(
      `SELECT
         SUM(CASE WHEN role = 'customer' THEN 1 ELSE 0 END) AS total_customers,
         SUM(CASE WHEN role = 'shopkeeper' THEN 1 ELSE 0 END) AS total_shopkeepers,
         SUM(CASE WHEN role = 'delivery_partner' THEN 1 ELSE 0 END) AS total_dp
       FROM users`
    );
    const [[storeCounts]] = await pool.execute('SELECT COUNT(*) AS total_stores FROM stores');
    const [[orderStats]] = await pool.execute(
      `SELECT
         COUNT(*) AS total_orders,
         SUM(CASE WHEN order_status IN ('placed','confirmed','preparing','ready','assigned','picked_up','out_for_delivery') THEN 1 ELSE 0 END) AS active_orders,
         COALESCE(SUM(CASE WHEN order_status != 'cancelled' THEN grand_total ELSE 0 END), 0) AS total_gmv
       FROM orders`
    );
    const [[revStats]] = await pool.execute(
      `SELECT COALESCE(SUM(c.commission_amount + o.platform_fee), 0) AS platform_revenue
       FROM orders o
       LEFT JOIN commissions c ON c.order_id = o.order_id
       WHERE o.order_status != 'cancelled'`
    );

    return successResponse(res, {
      total_customers: Number(userCounts.total_customers || 0),
      total_shopkeepers: Number(userCounts.total_shopkeepers || 0),
      total_dp: Number(userCounts.total_dp || 0),
      total_stores: Number(storeCounts.total_stores || 0),
      total_orders: Number(orderStats.total_orders || 0),
      active_orders: Number(orderStats.active_orders || 0),
      total_gmv: Number(orderStats.total_gmv || 0),
      platform_revenue: Number(revStats.platform_revenue || 0),
    }, 'Admin KPIs retrieved');
  } catch (err) {
    logger.error('Admin KPIs error:', err);
    return errorResponse(res, err.message, 500);
  }
});

router.get('/users', async (req, res) => {
  try {
    const { q, role, status, page, limit } = req.query;
    const result = await UserModel.list({
      q: q || undefined,
      role: role || undefined,
      status: status || undefined,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 50,
    });
    return successResponse(res, { users: result.rows, total: result.total }, 'Users retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.patch('/users/:id/suspend', async (req, res) => {
  try {
    await UserModel.updateStatus(req.params.id, 'suspended');
    return successResponse(res, null, 'User suspended');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.patch('/users/:id/activate', async (req, res) => {
  try {
    await UserModel.updateStatus(req.params.id, 'active');
    await pool.execute(
      "UPDATE delivery_partner_profiles SET approval_status = 'approved' WHERE user_id = ?",
      [req.params.id]
    );
    return successResponse(res, null, 'User activated');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.get('/stores', async (req, res) => {
  try {
    const { q, approval_status, page, limit } = req.query;
    const result = await StoreModel.list({
      q: q || undefined,
      approvalStatus: approval_status || undefined,
      allStatuses: !approval_status,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 50,
    });
    return successResponse(res, { stores: result.rows, total: result.total }, 'Stores retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.patch('/stores/:id/:action', async (req, res) => {
  try {
    const map = { approve: 'approved', reject: 'rejected', suspend: 'suspended' };
    const status = map[req.params.action];
    if (!status) return errorResponse(res, 'Invalid action', 400);
    await StoreModel.updateApprovalStatus(req.params.id, status);
    return successResponse(res, null, `Store ${status}`);
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.get('/orders', async (req, res) => {
  try {
    const { q, status, page, limit } = req.query;
    const result = await OrderModel.listAll({
      q: q || undefined,
      status: status || undefined,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 50,
    });
    return successResponse(res, { orders: result.rows, total: result.total }, 'Orders retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.patch('/orders/:id/cancel', async (req, res) => {
  try {
    await OrderService.updateOrderStatus(req.params.id, 'cancelled', req.user.user_id, 'Cancelled by admin');
    return successResponse(res, null, 'Order cancelled');
  } catch (err) {
    return errorResponse(res, err.message, err.statusCode || 500);
  }
});

router.get('/finance/summary', async (req, res) => {
  try {
    const [cfgRows] = await pool.execute('SELECT config_key, config_value FROM platform_config');
    const cfg = Object.fromEntries(cfgRows.map((r) => [r.config_key, parseFloat(r.config_value)]));

    const [[gmvRow]] = await pool.execute(
      `SELECT COALESCE(SUM(grand_total), 0) AS total_gmv FROM orders WHERE order_status != 'cancelled'`
    );
    const [[revRow]] = await pool.execute(
      `SELECT COALESCE(SUM(c.commission_amount + o.platform_fee), 0) AS platform_revenue
       FROM orders o LEFT JOIN commissions c ON c.order_id = o.order_id WHERE o.order_status != 'cancelled'`
    );
    const [[settleRow]] = await pool.execute(
      `SELECT
         COALESCE(SUM(CASE WHEN settlement_status = 'pending' THEN amount ELSE 0 END), 0) AS pending_settlements,
         COALESCE(SUM(CASE WHEN settlement_status = 'completed' AND MONTH(settled_at) = MONTH(CURDATE()) AND YEAR(settled_at) = YEAR(CURDATE()) THEN amount ELSE 0 END), 0) AS settled_this_month
       FROM settlements`
    );

    return successResponse(res, {
      total_gmv: Number(gmvRow.total_gmv || 0),
      platform_revenue: Number(revRow.platform_revenue || 0),
      pending_settlements: Number(settleRow.pending_settlements || 0),
      settled_this_month: Number(settleRow.settled_this_month || 0),
      commission_rate: cfg.platform_commission_rate ?? 5,
      platform_fee_flat: cfg.platform_fee_flat ?? 10,
      delivery_fee_base: cfg.delivery_fee_base ?? 20,
      dp_earn_base: cfg.delivery_partner_earn_base ?? 20,
    }, 'Finance summary retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.get('/finance/settlements', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit || '20', 10), 100);
    const [settlements] = await pool.execute(
      `SELECT s.*, u.name AS beneficiary_name
       FROM settlements s
       LEFT JOIN users u ON u.user_id = s.beneficiary_id
       ORDER BY s.created_at DESC LIMIT ${limit}`
    );
    return successResponse(res, { settlements }, 'Settlements retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.post('/finance/settlements/:id/mark-settled', async (req, res) => {
  try {
    const ref = `STL-${req.params.id}-${Date.now()}`;
    await pool.execute(
      "UPDATE settlements SET settlement_status = 'completed', settlement_reference = ?, settled_at = NOW() WHERE settlement_id = ?",
      [ref, req.params.id]
    );
    return successResponse(res, null, 'Settlement marked completed');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.get('/finance/transactions', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit || '20', 10), 100);
    const [transactions] = await pool.execute(
      `SELECT * FROM financial_transactions ORDER BY created_at DESC LIMIT ${limit}`
    );
    return successResponse(res, { transactions }, 'Transactions retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.get('/finance/report', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT transaction_id, order_id, beneficiary_type, beneficiary_id, transaction_type, amount, status, created_at FROM financial_transactions ORDER BY created_at DESC'
    );
    const header = 'transaction_id,order_id,beneficiary_type,beneficiary_id,transaction_type,amount,status,created_at';
    const lines = rows.map((r) =>
      [r.transaction_id, r.order_id, r.beneficiary_type, r.beneficiary_id, r.transaction_type, r.amount, r.status, r.created_at.toISOString()].join(',')
    );
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="admin-finance-report.csv"');
    return res.send([header, ...lines].join('\n'));
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.get('/config', async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT config_key, config_value FROM platform_config');
    const config = Object.fromEntries(rows.map((r) => [r.config_key, r.config_value]));
    return successResponse(res, { config }, 'Config retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.put('/config', async (req, res) => {
  try {
    const entries = Object.entries(req.body || {});
    for (const [key, val] of entries) {
      if (val !== undefined && val !== null) {
        await pool.execute(
          `INSERT INTO platform_config (config_key, config_value) VALUES (?, ?)
           ON DUPLICATE KEY UPDATE config_value = VALUES(config_value)`,
          [key, String(val)]
        );
      }
    }
    const [rows] = await pool.execute('SELECT config_key, config_value FROM platform_config');
    const config = Object.fromEntries(rows.map((r) => [r.config_key, r.config_value]));
    return successResponse(res, { config }, 'Configuration saved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

module.exports = router;
