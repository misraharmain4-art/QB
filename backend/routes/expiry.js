const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const StoreModel = require('../models/StoreModel');
const ExpiryService = require('../services/ExpiryService');
const { authenticate, authorize } = require('../middleware/auth');
const { successResponse, errorResponse } = require('../utils/apiResponse');

// ── Admin Expiry Endpoints ────────────────────────────────────────────────────
router.get('/admin/overview', authenticate, authorize('admin'), async (req, res) => {
  try {
    const [[stats]] = await pool.execute(
      `SELECT
         COUNT(*) AS total_batches,
         SUM(CASE WHEN status = 'fresh' THEN 1 ELSE 0 END) AS fresh_count,
         SUM(CASE WHEN status = 'expiring_soon' THEN 1 ELSE 0 END) AS expiring_soon_count,
         SUM(CASE WHEN status = 'critical' THEN 1 ELSE 0 END) AS critical_count,
         SUM(CASE WHEN status = 'expiring_today' THEN 1 ELSE 0 END) AS expiring_today_count,
         SUM(CASE WHEN status = 'expired' THEN 1 ELSE 0 END) AS expired_count,
         COALESCE(SUM(CASE WHEN status IN ('expiring_soon','critical','expiring_today') THEN available_qty * selling_price ELSE 0 END), 0) AS near_expiry_value,
         COALESCE(SUM(CASE WHEN status = 'expired' THEN available_qty * selling_price ELSE 0 END), 0) AS expired_value
       FROM inventory_batches WHERE status != 'disposed'`
    );
    return successResponse(res, stats, 'Admin expiry overview');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.get('/admin/batches', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { status, store_id, q } = req.query;
    const conds = ['1=1'];
    const params = [];
    if (status) { conds.push('b.status = ?'); params.push(status); }
    if (store_id) { conds.push('b.store_id = ?'); params.push(store_id); }
    if (q) { conds.push('(p.name LIKE ? OR b.batch_number LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }

    const [batches] = await pool.execute(
      `SELECT b.*, DATEDIFF(b.expiry_date, CURDATE()) AS days_left,
              p.name AS product_name, p.sku, s.store_name
       FROM inventory_batches b
       JOIN products p ON p.product_id = b.product_id
       JOIN stores s ON s.store_id = b.store_id
       WHERE ${conds.join(' AND ')}
       ORDER BY b.expiry_date ASC LIMIT 100`,
      params
    );
    return successResponse(res, { batches }, 'Batches retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.post('/admin/check', authenticate, authorize('admin'), async (req, res) => {
  try {
    const result = await ExpiryService.runExpiryCheck();
    return successResponse(res, result, 'Expiry check completed');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.get('/admin/alerts', authenticate, authorize('admin'), async (req, res) => {
  try {
    const [alerts] = await pool.execute(
      `SELECT a.*, s.store_name FROM expiry_alerts a
       JOIN stores s ON s.store_id = a.store_id
       ORDER BY a.created_at DESC LIMIT 50`
    );
    return successResponse(res, { alerts }, 'Expiry alerts retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.get('/admin/report', authenticate, authorize('admin'), async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT b.batch_id, s.store_name, p.name AS product_name, p.sku, b.batch_number,
              b.mfg_date, b.expiry_date, DATEDIFF(b.expiry_date, CURDATE()) AS days_left,
              b.received_qty, b.available_qty, b.reserved_qty, b.selling_price, b.status
       FROM inventory_batches b
       JOIN products p ON p.product_id = b.product_id
       JOIN stores s ON s.store_id = b.store_id
       ORDER BY b.expiry_date ASC`
    );
    const header = 'batch_id,store_name,product_name,sku,batch_number,mfg_date,expiry_date,days_left,received_qty,available_qty,reserved_qty,selling_price,status';
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = rows.map((r) =>
      [
        r.batch_id,
        esc(r.store_name),
        esc(r.product_name),
        esc(r.sku),
        esc(r.batch_number),
        r.mfg_date ? new Date(r.mfg_date).toISOString().slice(0, 10) : '',
        r.expiry_date ? new Date(r.expiry_date).toISOString().slice(0, 10) : '',
        r.days_left,
        r.received_qty,
        r.available_qty,
        r.reserved_qty,
        r.selling_price,
        r.status,
      ].join(',')
    );
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="expiry-report.csv"');
    return res.send([header, ...lines].join('\n'));
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

// ── Shopkeeper Expiry Endpoints ───────────────────────────────────────────────
router.get('/shopkeeper/overview', authenticate, authorize('shopkeeper'), async (req, res) => {
  try {
    const store = await StoreModel.findByOwner(req.user.user_id);
    if (!store) return successResponse(res, {}, 'No store yet');
    const [[stats]] = await pool.execute(
      `SELECT
         COUNT(*) AS total_batches,
         SUM(CASE WHEN status = 'fresh' THEN 1 ELSE 0 END) AS fresh_count,
         SUM(CASE WHEN status IN ('expiring_soon','critical','expiring_today') THEN 1 ELSE 0 END) AS near_expiry_count,
         SUM(CASE WHEN status = 'expired' THEN 1 ELSE 0 END) AS expired_count
       FROM inventory_batches WHERE store_id = ? AND status != 'disposed'`,
      [store.store_id]
    );
    return successResponse(res, stats, 'Shopkeeper expiry overview');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.get('/shopkeeper/batches', authenticate, authorize('shopkeeper'), async (req, res) => {
  try {
    const store = await StoreModel.findByOwner(req.user.user_id);
    if (!store) return successResponse(res, { batches: [] }, 'No store yet');
    const [batches] = await pool.execute(
      `SELECT b.*, DATEDIFF(b.expiry_date, CURDATE()) AS days_left, p.name AS product_name
       FROM inventory_batches b
       JOIN products p ON p.product_id = b.product_id
       WHERE b.store_id = ?
       ORDER BY b.expiry_date ASC`,
      [store.store_id]
    );
    return successResponse(res, { batches }, 'Shopkeeper batches retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.post('/shopkeeper/batches', authenticate, authorize('shopkeeper'), async (req, res) => {
  try {
    const store = await StoreModel.findByOwner(req.user.user_id);
    if (!store) return errorResponse(res, 'Register a store first', 400);

    const { product_id, batch_number, mfg_date, expiry_date, purchase_price, selling_price, received_qty, supplier_name } = req.body;
    if (!product_id || !batch_number || !expiry_date || !received_qty) {
      return errorResponse(res, 'product_id, batch_number, expiry_date, and received_qty are required', 400);
    }

    const daysLeft = Math.ceil((new Date(expiry_date) - new Date()) / (1000 * 60 * 60 * 24));
    const status = ExpiryService.classifyDaysLeft(daysLeft);

    const [result] = await pool.execute(
      `INSERT INTO inventory_batches
        (store_id, product_id, batch_number, mfg_date, expiry_date, purchase_price, selling_price, received_qty, available_qty, supplier_name, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        store.store_id,
        product_id,
        batch_number,
        mfg_date || null,
        expiry_date,
        purchase_price || 0,
        selling_price || 0,
        received_qty,
        received_qty,
        supplier_name || null,
        status,
      ]
    );
    return successResponse(res, { batch_id: result.insertId, status }, 'Batch added', 201);
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.patch('/shopkeeper/batches/:id/dispose', authenticate, authorize('shopkeeper'), async (req, res) => {
  try {
    const store = await StoreModel.findByOwner(req.user.user_id);
    if (!store) return errorResponse(res, 'Store not found', 404);
    await pool.execute(
      "UPDATE inventory_batches SET status = 'disposed', wastage_qty = wastage_qty + available_qty, available_qty = 0 WHERE batch_id = ? AND store_id = ?",
      [req.params.id, store.store_id]
    );
    return successResponse(res, null, 'Batch disposed');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

// Shopkeeper approves near-expiry discount % & marks inventory verification timestamp
router.post('/shopkeeper/batches/:id/discount', authenticate, authorize('shopkeeper'), async (req, res) => {
  try {
    const store = await StoreModel.findByOwner(req.user.user_id);
    if (!store) return errorResponse(res, 'Store not found', 404);
    const pct = Math.min(70, Math.max(0, Number(req.body.discount_pct || 0)));
    await pool.execute(
      'UPDATE inventory_batches SET near_expiry_discount_pct = ?, discount_approved = ?, last_verified_at = NOW() WHERE batch_id = ? AND store_id = ?',
      [pct, pct > 0 ? 1 : 0, req.params.id, store.store_id]
    );
    return successResponse(res, { discount_pct: pct }, 'Near-expiry discount updated');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

// Shopkeeper Smart Store Assistant & Business Intelligence
router.get('/shopkeeper/assistant', authenticate, authorize('shopkeeper'), async (req, res) => {
  try {
    const store = await StoreModel.findByOwner(req.user.user_id);
    if (!store) return successResponse(res, { has_store: false }, 'No store registered');

    const [[invVal]] = await pool.execute(
      `SELECT COALESCE(SUM(price * quantity_available), 0) AS inventory_value,
              COUNT(*) AS total_skus,
              SUM(CASE WHEN availability_status IN ('low_stock','out_of_stock') THEN 1 ELSE 0 END) AS low_stock_skus
       FROM store_inventory WHERE store_id = ?`,
      [store.store_id]
    );
    const [[wastage]] = await pool.execute(
      `SELECT COALESCE(SUM(CASE WHEN status IN ('expired','disposed') THEN (wastage_qty + available_qty) ELSE 0 END), 0) AS wastage_units,
              COALESCE(SUM(CASE WHEN status IN ('expired','disposed') THEN (wastage_qty + available_qty) * purchase_price ELSE 0 END), 0) AS estimated_wastage_value
       FROM inventory_batches WHERE store_id = ?`,
      [store.store_id]
    );
    const [nearExpiry] = await pool.execute(
      `SELECT b.batch_id, b.batch_number, p.name AS product_name, b.available_qty, b.expiry_date,
              DATEDIFF(b.expiry_date, CURDATE()) AS days_left, b.near_expiry_discount_pct
       FROM inventory_batches b
       JOIN products p ON p.product_id = b.product_id
       WHERE b.store_id = ? AND b.status IN ('expiring_soon','critical','expiring_today') AND b.available_qty > 0
       ORDER BY b.expiry_date ASC LIMIT 10`,
      [store.store_id]
    );
    const [fastMovers] = await pool.execute(
      `SELECT oi.product_name_snapshot AS name, SUM(oi.quantity) AS units_sold, SUM(oi.line_total) AS sales
       FROM order_items oi
       JOIN orders o ON o.order_id = oi.order_id
       WHERE o.store_id = ? AND o.order_status != 'cancelled'
       GROUP BY oi.product_id, oi.product_name_snapshot
       ORDER BY units_sold DESC LIMIT 6`,
      [store.store_id]
    );
    const [restockSuggestions] = await pool.execute(
      `SELECT si.inventory_id, p.name, si.quantity_available, si.price
       FROM store_inventory si
       JOIN products p ON p.product_id = si.product_id
       WHERE si.store_id = ? AND si.quantity_available <= 10
       ORDER BY si.quantity_available ASC LIMIT 8`,
      [store.store_id]
    );
    const [[pendingReturns]] = await pool.execute(
      "SELECT COUNT(*) AS cnt FROM return_requests WHERE store_id = ? AND status IN ('requested','under_review','inspection_pending')",
      [store.store_id]
    );

    return successResponse(res, {
      has_store: true,
      confirmed_inventory_value: Number(invVal.inventory_value || 0),
      total_skus: Number(invVal.total_skus || 0),
      low_stock_skus: Number(invVal.low_stock_skus || 0),
      wastage_units: Number(wastage.wastage_units || 0),
      estimated_wastage_value: Number(wastage.estimated_wastage_value || 0),
      pending_returns: Number(pendingReturns.cnt || 0),
      near_expiry_recommendations: nearExpiry.map((b) => ({
        ...b,
        suggested_discount_pct: b.days_left <= 3 ? 30 : b.days_left <= 7 ? 20 : 10,
      })),
      fast_moving_products: fastMovers,
      restock_suggestions: restockSuggestions,
    }, 'Smart Store Assistant data retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

module.exports = router;
