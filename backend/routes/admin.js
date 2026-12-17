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

async function logAudit(actorUserId, action, targetTable, targetId = null, details = null) {
  try {
    await pool.execute(
      `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, after_state)
       VALUES (?, ?, ?, ?, ?)`,
      [actorUserId, action, targetTable, targetId, details ? JSON.stringify(details) : null]
    );
  } catch (err) {
    logger.warn('Audit log write skipped:', err.message);
  }
}

router.get('/dashboard/kpis', async (req, res) => {
  try {
    const range = req.query.range || 'all';
    const dateCond =
      range === 'today'
        ? 'DATE(created_at) = CURDATE()'
        : range === '7d'
          ? 'created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)'
          : range === '30d'
            ? 'created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)'
            : '1=1';
    const orderDateCond = dateCond.replace(/created_at/g, 'o.created_at');

    const [[userCounts]] = await pool.execute(
      `SELECT
         SUM(CASE WHEN role = 'customer' THEN 1 ELSE 0 END) AS total_customers,
         SUM(CASE WHEN role = 'shopkeeper' THEN 1 ELSE 0 END) AS total_shopkeepers,
         SUM(CASE WHEN role = 'delivery_partner' THEN 1 ELSE 0 END) AS total_dp
       FROM users`
    );
    const [[storeCounts]] = await pool.execute('SELECT COUNT(*) AS total_stores FROM stores');
    const [[prodCounts]] = await pool.execute('SELECT COUNT(*) AS total_products FROM products WHERE is_active = 1');
    const [[lowStockRow]] = await pool.execute(
      "SELECT COUNT(*) AS low_stock_count FROM store_inventory WHERE availability_status IN ('low_stock','out_of_stock')"
    );
    const [[orderStats]] = await pool.execute(
      `SELECT
         COUNT(*) AS total_orders,
         SUM(CASE WHEN order_status IN ('placed','confirmed','preparing','ready','assigned','picked_up','out_for_delivery') THEN 1 ELSE 0 END) AS active_orders,
         SUM(CASE WHEN order_status = 'delivered' THEN 1 ELSE 0 END) AS delivered_orders,
         SUM(CASE WHEN order_status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_orders,
         COALESCE(SUM(CASE WHEN order_status != 'cancelled' THEN grand_total ELSE 0 END), 0) AS total_gmv
       FROM orders WHERE ${dateCond}`
    );
    const [[revStats]] = await pool.execute(
      `SELECT COALESCE(SUM(c.commission_amount + o.platform_fee), 0) AS platform_revenue
       FROM orders o
       LEFT JOIN commissions c ON c.order_id = o.order_id
       WHERE o.order_status != 'cancelled' AND ${orderDateCond}`
    );
    const [statusBreakdown] = await pool.execute(
      `SELECT order_status, COUNT(*) AS cnt FROM orders WHERE ${dateCond} GROUP BY order_status`
    );
    const [dailyRevenue] = await pool.execute(
      `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day,
              COALESCE(SUM(CASE WHEN order_status != 'cancelled' THEN grand_total ELSE 0 END), 0) AS revenue,
              COUNT(*) AS orders
       FROM orders
       WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 14 DAY)
       GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
       ORDER BY day ASC`
    );

    return successResponse(res, {
      total_customers: Number(userCounts.total_customers || 0),
      total_shopkeepers: Number(userCounts.total_shopkeepers || 0),
      total_dp: Number(userCounts.total_dp || 0),
      total_stores: Number(storeCounts.total_stores || 0),
      total_products: Number(prodCounts.total_products || 0),
      low_stock_count: Number(lowStockRow.low_stock_count || 0),
      total_orders: Number(orderStats.total_orders || 0),
      active_orders: Number(orderStats.active_orders || 0),
      delivered_orders: Number(orderStats.delivered_orders || 0),
      cancelled_orders: Number(orderStats.cancelled_orders || 0),
      total_gmv: Number(orderStats.total_gmv || 0),
      platform_revenue: Number(revStats.platform_revenue || 0),
      status_breakdown: statusBreakdown,
      daily_revenue: dailyRevenue,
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
    await logAudit(req.user.user_id, `store_${req.params.action}`, 'stores', req.params.id, { status });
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
    await logAudit(req.user.user_id, 'order_cancelled', 'orders', req.params.id);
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

// ── Products Management ───────────────────────────────────────────────────────
router.get('/products', async (req, res) => {
  try {
    const { q, category_id, approval_status } = req.query;
    const conds = ['1=1'];
    const params = [];
    if (q) { conds.push('(p.name LIKE ? OR p.brand LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
    if (category_id) { conds.push('p.category_id = ?'); params.push(category_id); }
    if (approval_status) { conds.push('p.approval_status = ?'); params.push(approval_status); }
    const [products] = await pool.execute(
      `SELECT p.*, c.name AS category_name FROM products p
       LEFT JOIN categories c ON c.category_id = p.category_id
       WHERE ${conds.join(' AND ')} ORDER BY p.created_at DESC LIMIT 100`,
      params
    );
    return successResponse(res, { products }, 'Products retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.post('/products', async (req, res) => {
  try {
    const { category_id, name, brand, sku, unit, description, image_url, discount_price } = req.body;
    if (!category_id || !name || !unit) {
      return errorResponse(res, 'category_id, name, and unit are required', 400);
    }
    const [r] = await pool.execute(
      `INSERT INTO products (category_id, name, brand, sku, unit, description, image_url, discount_price, is_active, approval_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 'approved')`,
      [category_id, name, brand || null, sku || null, unit, description || null, image_url || null, discount_price || null]
    );
    return successResponse(res, { product_id: r.insertId }, 'Product created', 201);
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.patch('/products/:id', async (req, res) => {
  try {
    const allowed = ['name', 'brand', 'sku', 'unit', 'description', 'image_url', 'category_id', 'is_active', 'approval_status', 'discount_price'];
    const fields = [];
    const vals = [];
    for (const k of allowed) {
      if (req.body[k] !== undefined) { fields.push(`${k} = ?`); vals.push(req.body[k]); }
    }
    if (!fields.length) return errorResponse(res, 'No fields to update', 400);
    vals.push(req.params.id);
    await pool.execute(`UPDATE products SET ${fields.join(', ')}, updated_at = NOW() WHERE product_id = ?`, vals);
    return successResponse(res, null, 'Product updated');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.delete('/products/:id', async (req, res) => {
  try {
    await pool.execute("UPDATE products SET is_active = 0, approval_status = 'archived' WHERE product_id = ?", [req.params.id]);
    await logAudit(req.user.user_id, 'product_archived', 'products', req.params.id);
    return successResponse(res, null, 'Product archived');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

// ── Categories Management ─────────────────────────────────────────────────────
router.get('/categories', async (req, res) => {
  try {
    const [categories] = await pool.execute('SELECT * FROM categories ORDER BY display_order ASC, name ASC');
    return successResponse(res, { categories }, 'Categories retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.post('/categories', async (req, res) => {
  try {
    const { name, slug, icon_url, display_order } = req.body;
    if (!name || !slug) return errorResponse(res, 'name and slug are required', 400);
    const [r] = await pool.execute(
      'INSERT INTO categories (name, slug, icon_url, display_order, is_active) VALUES (?, ?, ?, ?, 1)',
      [name, slug, icon_url || null, display_order || 0]
    );
    return successResponse(res, { category_id: r.insertId }, 'Category created', 201);
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.patch('/categories/:id', async (req, res) => {
  try {
    const allowed = ['name', 'slug', 'icon_url', 'display_order', 'is_active'];
    const fields = [];
    const vals = [];
    for (const k of allowed) {
      if (req.body[k] !== undefined) { fields.push(`${k} = ?`); vals.push(req.body[k]); }
    }
    if (!fields.length) return errorResponse(res, 'No fields to update', 400);
    vals.push(req.params.id);
    await pool.execute(`UPDATE categories SET ${fields.join(', ')} WHERE category_id = ?`, vals);
    return successResponse(res, null, 'Category updated');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.delete('/categories/:id', async (req, res) => {
  try {
    const [[{ cnt }]] = await pool.execute('SELECT COUNT(*) AS cnt FROM products WHERE category_id = ? AND is_active = 1', [req.params.id]);
    if (cnt > 0) return errorResponse(res, 'Cannot delete category with active products', 409);
    await pool.execute('UPDATE categories SET is_active = 0 WHERE category_id = ?', [req.params.id]);
    return successResponse(res, null, 'Category deactivated');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

// ── Coupons Management ────────────────────────────────────────────────────────
router.get('/coupons', async (req, res) => {
  try {
    const [coupons] = await pool.execute('SELECT * FROM coupons ORDER BY created_at DESC');
    return successResponse(res, { coupons }, 'Coupons retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.post('/coupons', async (req, res) => {
  try {
    const { code, discount_type, discount_value, min_order_amount, max_discount, usage_limit, start_date, expiry_date } = req.body;
    if (!code || discount_value === undefined) return errorResponse(res, 'code and discount_value are required', 400);
    const [r] = await pool.execute(
      `INSERT INTO coupons (code, discount_type, discount_value, min_order_amount, max_discount, usage_limit, start_date, expiry_date, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [code.toUpperCase(), discount_type || 'percentage', discount_value, min_order_amount || 0, max_discount || null, usage_limit || null, start_date || null, expiry_date || null]
    );
    return successResponse(res, { coupon_id: r.insertId }, 'Coupon created', 201);
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.patch('/coupons/:id', async (req, res) => {
  try {
    const allowed = ['discount_type', 'discount_value', 'min_order_amount', 'max_discount', 'usage_limit', 'start_date', 'expiry_date'];
    const fields = [];
    const vals = [];
    for (const k of allowed) {
      if (req.body[k] !== undefined) {
        fields.push(`${k} = ?`);
        vals.push(req.body[k] === '' ? null : req.body[k]);
      }
    }
    if (req.body.is_active !== undefined) {
      fields.push('is_active = ?');
      vals.push(req.body.is_active ? 1 : 0);
    }
    if (!fields.length) return errorResponse(res, 'No fields to update', 400);
    vals.push(req.params.id);
    await pool.execute(`UPDATE coupons SET ${fields.join(', ')} WHERE coupon_id = ?`, vals);
    return successResponse(res, null, 'Coupon updated');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.delete('/coupons/:id', async (req, res) => {
  try {
    await pool.execute('DELETE FROM coupons WHERE coupon_id = ?', [req.params.id]);
    return successResponse(res, null, 'Coupon deleted');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

// ── Reviews Moderation ────────────────────────────────────────────────────────
router.get('/reviews', async (req, res) => {
  try {
    const [reviews] = await pool.execute(
      `SELECT sr.*, u.name AS customer_name, s.store_name
       FROM store_reviews sr
       JOIN users u ON u.user_id = sr.customer_id
       JOIN stores s ON s.store_id = sr.store_id
       ORDER BY sr.created_at DESC LIMIT 50`
    );
    return successResponse(res, { reviews }, 'Reviews retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.patch('/reviews/:id', async (req, res) => {
  try {
    const { status } = req.body;
    if (!['visible', 'hidden', 'reported'].includes(status)) return errorResponse(res, 'Invalid status', 400);
    await pool.execute('UPDATE store_reviews SET status = ? WHERE review_id = ?', [status, req.params.id]);
    return successResponse(res, null, 'Review updated');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

// ── Notifications ─────────────────────────────────────────────────────────────
router.get('/notifications', async (req, res) => {
  try {
    const [notifications] = await pool.execute(
      `SELECT n.*, u.name AS user_name FROM notifications n
       JOIN users u ON u.user_id = n.user_id
       ORDER BY n.created_at DESC LIMIT 50`
    );
    return successResponse(res, { notifications }, 'Notifications retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.post('/notifications', async (req, res) => {
  try {
    const { target_role, title, body } = req.body;
    if (!title || !body) return errorResponse(res, 'title and body are required', 400);
    const [users] = target_role
      ? await pool.execute('SELECT user_id FROM users WHERE role = ? AND status = "active"', [target_role])
      : await pool.execute('SELECT user_id FROM users WHERE status = "active"');
    for (const u of users) {
      await pool.execute(
        'INSERT INTO notifications (user_id, type, title, body) VALUES (?, "announcement", ?, ?)',
        [u.user_id, title, body]
      );
    }
    return successResponse(res, { sent_count: users.length }, 'Notifications sent', 201);
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

// ── Support Tickets / Complaints ──────────────────────────────────────────────
router.get('/support-tickets', async (req, res) => {
  try {
    const [tickets] = await pool.execute(
      `SELECT c.*, u.name AS reporter_name, u.email AS reporter_email
       FROM complaints c
       JOIN users u ON u.user_id = c.reporter_user_id
       ORDER BY c.created_at DESC LIMIT 50`
    );
    return successResponse(res, { tickets }, 'Support tickets retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.patch('/support-tickets/:id', async (req, res) => {
  try {
    const { status, resolution_note } = req.body;
    await pool.execute(
      `UPDATE complaints SET status = ?, resolution_note = COALESCE(?, resolution_note),
       resolved_at = IF(? IN ('resolved','closed'), NOW(), resolved_at) WHERE complaint_id = ?`,
      [status, resolution_note || null, status, req.params.id]
    );
    return successResponse(res, null, 'Ticket updated');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

// ── Audit Logs ────────────────────────────────────────────────────────────────
router.get('/audit-logs', async (req, res) => {
  try {
    const [logs] = await pool.execute(
      `SELECT a.*, u.name AS actor_name FROM audit_logs a
       LEFT JOIN users u ON u.user_id = a.actor_user_id
       ORDER BY a.created_at DESC LIMIT 100`
    );
    return successResponse(res, { logs }, 'Audit logs retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

// ── Delivery Management ───────────────────────────────────────────────────────
router.get('/delivery-agents', async (req, res) => {
  try {
    const [agents] = await pool.execute(
      `SELECT u.user_id, u.name, u.email, u.status, u.created_at,
              dp.availability_status, dp.approval_status, dp.vehicle_type, dp.phone,
              (SELECT COUNT(*) FROM delivery_assignments da WHERE da.delivery_partner_id = u.user_id AND da.assignment_status = 'delivered') AS completed_deliveries,
              (SELECT COUNT(*) FROM delivery_assignments da WHERE da.delivery_partner_id = u.user_id AND da.assignment_status IN ('accepted','picked_up')) AS active_deliveries,
              (SELECT COALESCE(SUM(earning_amount), 0) FROM delivery_assignments da WHERE da.delivery_partner_id = u.user_id AND da.assignment_status = 'delivered') AS total_earnings
       FROM users u
       LEFT JOIN delivery_partner_profiles dp ON dp.user_id = u.user_id
       WHERE u.role = 'delivery_partner'
       ORDER BY FIELD(u.status, 'active', 'suspended'), dp.availability_status DESC, u.name ASC`
    );
    return successResponse(res, { agents }, 'Delivery agents retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.patch('/delivery-agents/:id/status', async (req, res) => {
  try {
    const { approval_status, availability_status, user_status } = req.body;
    const partnerId = req.params.id;
    if (user_status && ['active', 'suspended'].includes(user_status)) {
      await UserModel.updateStatus(partnerId, user_status);
    }
    if (approval_status || availability_status) {
      await pool.execute(
        `INSERT INTO delivery_partner_profiles (user_id, approval_status, availability_status)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE
           approval_status = COALESCE(VALUES(approval_status), approval_status),
           availability_status = COALESCE(VALUES(availability_status), availability_status)`,
        [partnerId, approval_status || 'approved', availability_status || 'offline']
      );
    }
    await logAudit(req.user.user_id, 'delivery_partner_updated', 'delivery_partner_profiles', partnerId, req.body);
    return successResponse(res, null, 'Delivery partner updated');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.post('/deliveries/assign', async (req, res) => {
  try {
    const { order_id, delivery_partner_id } = req.body;
    if (!order_id || !delivery_partner_id) {
      return errorResponse(res, 'order_id and delivery_partner_id are required', 400);
    }
    const [[partner]] = await pool.execute(
      "SELECT user_id, name FROM users WHERE user_id = ? AND role = 'delivery_partner' AND status = 'active' LIMIT 1",
      [delivery_partner_id]
    );
    if (!partner) return errorResponse(res, 'Valid active delivery partner not found', 404);

    const [[existing]] = await pool.execute(
      'SELECT assignment_id FROM delivery_assignments WHERE order_id = ? ORDER BY assignment_id DESC LIMIT 1',
      [order_id]
    );
    let assignmentId = existing?.assignment_id;
    if (assignmentId) {
      await pool.execute(
        "UPDATE delivery_assignments SET delivery_partner_id = ?, assignment_status = 'accepted', accepted_at = NOW() WHERE assignment_id = ?",
        [delivery_partner_id, assignmentId]
      );
    } else {
      const [ins] = await pool.execute(
        `INSERT INTO delivery_assignments (order_id, management_type, delivery_partner_id, assignment_status, earning_amount, accepted_at)
         VALUES (?, 'quickbasket', ?, 'accepted', 20, NOW())`,
        [order_id, delivery_partner_id]
      );
      assignmentId = ins.insertId;
    }
    await pool.execute("UPDATE orders SET order_status = IF(order_status IN ('placed','confirmed','preparing','ready'), 'assigned', order_status), updated_at = NOW() WHERE order_id = ?", [order_id]);
    await logAudit(req.user.user_id, 'delivery_assigned', 'delivery_assignments', assignmentId, { order_id, delivery_partner_id });
    const io = req.app.get('io');
    if (io) io.to(`order:${order_id}`).emit('delivery:assigned', { order_id, assignment_id: assignmentId, delivery_partner_id, partner_name: partner.name });
    return successResponse(res, { assignment_id: assignmentId, delivery_partner_id }, 'Delivery agent assigned');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

// Fair Smart Auto-Assignment: selects online/active agent with lowest active workload
router.post('/deliveries/smart-assign', async (req, res) => {
  try {
    const { order_id } = req.body;
    if (!order_id) return errorResponse(res, 'order_id is required', 400);

    const [candidates] = await pool.execute(
      `SELECT u.user_id, u.name, dp.availability_status,
              (SELECT COUNT(*) FROM delivery_assignments da
               WHERE da.delivery_partner_id = u.user_id AND da.assignment_status IN ('accepted','picked_up')) AS active_jobs
       FROM users u
       LEFT JOIN delivery_partner_profiles dp ON dp.user_id = u.user_id
       WHERE u.role = 'delivery_partner' AND u.status = 'active'
       ORDER BY IF(dp.availability_status = 'online', 0, 1) ASC, active_jobs ASC, u.user_id ASC
       LIMIT 1`
    );
    const chosen = candidates[0];
    if (!chosen) return errorResponse(res, 'No active delivery partner available', 404);

    const [[existing]] = await pool.execute(
      'SELECT assignment_id FROM delivery_assignments WHERE order_id = ? ORDER BY assignment_id DESC LIMIT 1',
      [order_id]
    );
    let assignmentId = existing?.assignment_id;
    if (assignmentId) {
      await pool.execute(
        "UPDATE delivery_assignments SET delivery_partner_id = ?, assignment_status = 'accepted', accepted_at = NOW() WHERE assignment_id = ?",
        [chosen.user_id, assignmentId]
      );
    } else {
      const [ins] = await pool.execute(
        "INSERT INTO delivery_assignments (order_id, management_type, delivery_partner_id, assignment_status, earning_amount, accepted_at) VALUES (?, 'quickbasket', ?, 'accepted', 20, NOW())",
        [order_id, chosen.user_id]
      );
      assignmentId = ins.insertId;
    }
    await pool.execute("UPDATE orders SET order_status = IF(order_status IN ('placed','confirmed','preparing','ready'), 'assigned', order_status) WHERE order_id = ?", [order_id]);
    const reason = `Fair-score selected ${chosen.name} (${chosen.active_jobs} active deliveries, status=${chosen.availability_status || 'active'})`;
    await logAudit(req.user.user_id, 'smart_delivery_assigned', 'delivery_assignments', assignmentId, { order_id, partner_id: chosen.user_id, reason });
    return successResponse(res, { assignment_id: assignmentId, partner: chosen, reason }, 'Smart assignment completed');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.get('/deliveries', async (req, res) => {
  try {
    const [deliveries] = await pool.execute(
      `SELECT da.assignment_id, o.order_id, da.management_type, da.delivery_partner_id,
              COALESCE(da.assignment_status, 'pending') AS assignment_status,
              COALESCE(da.earning_amount, 20) AS earning_amount,
              COALESCE(da.assigned_at, o.created_at) AS assigned_at,
              o.order_status, o.grand_total, s.store_name, s.latitude AS store_lat, s.longitude AS store_lng,
              u.name AS partner_name, a.latitude AS delivery_lat, a.longitude AS delivery_lng,
              lu.latitude AS dp_lat, lu.longitude AS dp_lng
       FROM orders o
       JOIN stores s ON s.store_id = o.store_id
       LEFT JOIN delivery_assignments da ON da.assignment_id = (
         SELECT assignment_id FROM delivery_assignments WHERE order_id = o.order_id ORDER BY assignment_id DESC LIMIT 1
       )
       LEFT JOIN users u ON u.user_id = da.delivery_partner_id
       LEFT JOIN addresses a ON a.address_id = o.delivery_address_id
       LEFT JOIN location_updates lu ON lu.update_id = (
         SELECT update_id FROM location_updates WHERE assignment_id = da.assignment_id ORDER BY update_id DESC LIMIT 1
       )
       WHERE o.fulfillment_type = 'home_delivery' AND o.order_status NOT IN ('cancelled','refunded')
       ORDER BY COALESCE(da.assigned_at, o.created_at) DESC LIMIT 60`
    );
    return successResponse(res, { deliveries }, 'Deliveries retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

module.exports = router;
