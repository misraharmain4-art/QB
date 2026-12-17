const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const StoreModel = require('../models/StoreModel');
const OrderModel = require('../models/OrderModel');
const PaymentService = require('../services/PaymentService');
const { authenticate, authorize } = require('../middleware/auth');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

const VALID_REASONS = [
  'damaged_product',
  'wrong_product',
  'missing_item',
  'expired_product',
  'poor_quality',
  'incorrect_quantity',
  'not_as_described',
  'other',
];

async function recordReturnHistory(conn, returnId, status, changedBy, notes) {
  await conn.execute(
    'INSERT INTO return_status_history (return_id, status, changed_by, notes) VALUES (?, ?, ?, ?)',
    [returnId, status, changedBy || null, notes || null]
  );
}

// ── Public Return Policies ───────────────────────────────────────────────────
router.get('/policies', async (_req, res) => {
  try {
    const [policies] = await pool.execute('SELECT * FROM return_policies WHERE is_active = 1 ORDER BY policy_id ASC');
    return successResponse(res, { policies }, 'Return policies retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

// ── Customer Returns & Exchanges ─────────────────────────────────────────────
router.get('/my', authenticate, authorize('customer'), async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT rr.*, s.store_name, o.order_status AS order_status_current
       FROM return_requests rr
       JOIN stores s ON s.store_id = rr.store_id
       JOIN orders o ON o.order_id = rr.order_id
       WHERE rr.customer_id = ?
       ORDER BY rr.created_at DESC LIMIT 50`,
      [req.user.user_id]
    );
    return successResponse(res, { returns: rows }, 'My returns retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.post('/', authenticate, authorize('customer'), async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { order_id, request_type = 'refund', reason, description, photo_url, items = [] } = req.body;
    if (!order_id || !VALID_REASONS.includes(reason) || !description?.trim()) {
      return errorResponse(res, 'order_id, valid reason, and description are required', 400);
    }

    const [[order]] = await conn.query('SELECT * FROM orders WHERE order_id = ? AND customer_id = ? LIMIT 1', [
      order_id,
      req.user.user_id,
    ]);
    if (!order) return errorResponse(res, 'Order not found', 404);
    if (order.order_status !== 'delivered') {
      return errorResponse(res, 'Only delivered orders are eligible for return or exchange', 400);
    }

    const [orderItems] = await conn.query(
      `SELECT oi.*, p.category_id, c.slug AS category_slug
       FROM order_items oi
       JOIN products p ON p.product_id = oi.product_id
       LEFT JOIN categories c ON c.category_id = p.category_id
       WHERE oi.order_id = ?`,
      [order_id]
    );

    const selectedItems =
      Array.isArray(items) && items.length > 0
        ? items
        : orderItems.map((oi) => ({ order_item_id: oi.order_item_id, quantity: oi.quantity }));

    let calcRefund = 0;
    const itemRows = [];
    for (const sel of selectedItems) {
      const oi = orderItems.find((x) => Number(x.order_item_id) === Number(sel.order_item_id));
      if (!oi) continue;
      const qty = Math.min(Math.max(1, parseInt(sel.quantity || 1, 10)), oi.quantity);
      calcRefund += Number(oi.unit_price_snapshot) * qty;
      itemRows.push({
        order_item_id: oi.order_item_id,
        product_id: oi.product_id,
        quantity: qty,
        unit_price: oi.unit_price_snapshot,
        replacement_product_id: sel.replacement_product_id || oi.product_id,
      });
    }
    if (itemRows.length === 0) return errorResponse(res, 'Select at least one valid order item', 400);

    await conn.beginTransaction();
    const [ins] = await conn.execute(
      `INSERT INTO return_requests
         (order_id, customer_id, store_id, request_type, reason, description, photo_url, status, refund_amount)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'requested', ?)`,
      [
        order_id,
        req.user.user_id,
        order.store_id,
        request_type === 'exchange' ? 'exchange' : 'refund',
        reason,
        description.trim(),
        photo_url || null,
        Number(calcRefund.toFixed(2)),
      ]
    );
    const returnId = ins.insertId;

    for (const it of itemRows) {
      await conn.execute(
        `INSERT INTO return_request_items (return_id, order_item_id, product_id, quantity, unit_price, replacement_product_id, replacement_price)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [returnId, it.order_item_id, it.product_id, it.quantity, it.unit_price, it.replacement_product_id, it.unit_price]
      );
    }

    await recordReturnHistory(conn, returnId, 'requested', req.user.user_id, 'Return/Exchange submitted by customer');
    await conn.commit();
    return successResponse(res, { return_id: returnId, status: 'requested', refund_amount: calcRefund }, 'Request submitted', 201);
  } catch (err) {
    await conn.rollback();
    logger.error('Create return error:', err);
    return errorResponse(res, err.message, 500);
  } finally {
    conn.release();
  }
});

router.patch('/:id/cancel', authenticate, authorize('customer'), async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[rr]] = await conn.query('SELECT * FROM return_requests WHERE return_id = ? AND customer_id = ? FOR UPDATE', [
      req.params.id,
      req.user.user_id,
    ]);
    if (!rr) return errorResponse(res, 'Return request not found', 404);
    if (!['requested', 'under_review'].includes(rr.status)) {
      return errorResponse(res, 'Request cannot be cancelled at this stage', 400);
    }
    await conn.execute("UPDATE return_requests SET status = 'cancelled', updated_at = NOW() WHERE return_id = ?", [req.params.id]);
    await recordReturnHistory(conn, req.params.id, 'cancelled', req.user.user_id, 'Cancelled by customer');
    await conn.commit();
    return successResponse(res, null, 'Return request cancelled');
  } catch (err) {
    await conn.rollback();
    return errorResponse(res, err.message, 500);
  } finally {
    conn.release();
  }
});

// ── Shopkeeper Return Management ─────────────────────────────────────────────
router.get('/shopkeeper', authenticate, authorize('shopkeeper'), async (req, res) => {
  try {
    const store = await StoreModel.findByOwner(req.user.user_id);
    if (!store) return successResponse(res, { returns: [] }, 'No store yet');
    const [returns] = await pool.execute(
      `SELECT rr.*, u.name AS customer_name, u.email AS customer_email
       FROM return_requests rr
       JOIN users u ON u.user_id = rr.customer_id
       WHERE rr.store_id = ?
       ORDER BY rr.created_at DESC LIMIT 50`,
      [store.store_id]
    );
    return successResponse(res, { returns }, 'Store return requests retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.patch('/shopkeeper/:id/decision', authenticate, authorize('shopkeeper'), async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const store = await StoreModel.findByOwner(req.user.user_id);
    if (!store) return errorResponse(res, 'Store not found', 404);

    const { status, inspection_result, resolution_note, schedule_pickup } = req.body;
    await conn.beginTransaction();
    const [[rr]] = await conn.query('SELECT * FROM return_requests WHERE return_id = ? AND store_id = ? FOR UPDATE', [
      req.params.id,
      store.store_id,
    ]);
    if (!rr) return errorResponse(res, 'Return request not found for your store', 404);

    const nextStatus = schedule_pickup ? 'pickup_scheduled' : status || rr.status;
    await conn.execute(
      `UPDATE return_requests
       SET status = ?, inspection_result = COALESCE(?, inspection_result), resolution_note = COALESCE(?, resolution_note),
           resolved_by = ?, updated_at = NOW()
       WHERE return_id = ?`,
      [nextStatus, inspection_result || null, resolution_note || null, req.user.user_id, req.params.id]
    );
    await recordReturnHistory(conn, req.params.id, nextStatus, req.user.user_id, resolution_note || 'Shopkeeper updated return');
    await conn.commit();
    return successResponse(res, { status: nextStatus }, 'Return request updated');
  } catch (err) {
    await conn.rollback();
    return errorResponse(res, err.message, 500);
  } finally {
    conn.release();
  }
});

// ── Delivery Partner Return Pickups ──────────────────────────────────────────
router.get('/delivery', authenticate, authorize('delivery_partner'), async (req, res) => {
  try {
    const [pickups] = await pool.execute(
      `SELECT rr.*, s.store_name, s.address_line AS store_address, u.name AS customer_name,
              CONCAT_WS(', ', a.address_line1, a.city, a.pincode) AS customer_address
       FROM return_requests rr
       JOIN stores s ON s.store_id = rr.store_id
       JOIN users u ON u.user_id = rr.customer_id
       JOIN orders o ON o.order_id = rr.order_id
       LEFT JOIN addresses a ON a.address_id = o.delivery_address_id
       WHERE rr.delivery_partner_id = ?
          OR (rr.delivery_partner_id IS NULL AND rr.status = 'pickup_scheduled')
       ORDER BY rr.updated_at DESC LIMIT 30`,
      [req.user.user_id]
    );
    return successResponse(res, { pickups }, 'Return pickups retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.patch('/delivery/:id/status', authenticate, authorize('delivery_partner'), async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { action } = req.body; // accept | picked_up | hand_over
    await conn.beginTransaction();
    const [[rr]] = await conn.query('SELECT * FROM return_requests WHERE return_id = ? FOR UPDATE', [req.params.id]);
    if (!rr) return errorResponse(res, 'Return pickup not found', 404);

    if (action === 'accept' && rr.status === 'pickup_scheduled') {
      await conn.execute(
        "UPDATE return_requests SET delivery_partner_id = ?, status = 'pickup_assigned', updated_at = NOW() WHERE return_id = ?",
        [req.user.user_id, req.params.id]
      );
      await recordReturnHistory(conn, req.params.id, 'pickup_assigned', req.user.user_id, 'Return pickup accepted by agent');
    } else if (action === 'picked_up' && rr.delivery_partner_id === req.user.user_id) {
      await conn.execute("UPDATE return_requests SET status = 'picked_up', updated_at = NOW() WHERE return_id = ?", [req.params.id]);
      await recordReturnHistory(conn, req.params.id, 'picked_up', req.user.user_id, 'Returned items picked up from customer');
    } else if (action === 'hand_over' && rr.delivery_partner_id === req.user.user_id) {
      await conn.execute("UPDATE return_requests SET status = 'inspection_pending', updated_at = NOW() WHERE return_id = ?", [req.params.id]);
      await recordReturnHistory(conn, req.params.id, 'inspection_pending', req.user.user_id, 'Handed over to store for safety inspection');
    } else {
      return errorResponse(res, 'Invalid return pickup transition', 400);
    }

    await conn.commit();
    return successResponse(res, null, 'Return pickup status updated');
  } catch (err) {
    await conn.rollback();
    return errorResponse(res, err.message, 500);
  } finally {
    conn.release();
  }
});

// ── Admin Return & Policy Management ─────────────────────────────────────────
router.get('/admin', authenticate, authorize('admin'), async (req, res) => {
  try {
    const [returns] = await pool.execute(
      `SELECT rr.*, s.store_name, u.name AS customer_name
       FROM return_requests rr
       JOIN stores s ON s.store_id = rr.store_id
       JOIN users u ON u.user_id = rr.customer_id
       ORDER BY rr.created_at DESC LIMIT 100`
    );
    return successResponse(res, { returns }, 'All return requests retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.patch('/admin/:id/resolve', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { action, resolution_note } = req.body; // approve_refund | create_exchange | reject | escalate
    const [[rr]] = await pool.query('SELECT * FROM return_requests WHERE return_id = ? LIMIT 1', [req.params.id]);
    if (!rr) return errorResponse(res, 'Return request not found', 404);

    if (action === 'approve_refund') {
      const order = await OrderModel.findById(rr.order_id);
      if (order && order.payment_status === 'paid') {
        await PaymentService.processRefund(rr.order_id, resolution_note || `Return #${rr.return_id}`, rr.refund_amount);
      }
      await pool.execute(
        "UPDATE return_requests SET status = 'refund_completed', resolution_note = COALESCE(?, resolution_note), resolved_by = ? WHERE return_id = ?",
        [resolution_note || 'Refund completed by admin', req.user.user_id, rr.return_id]
      );
      await recordReturnHistory(pool, rr.return_id, 'refund_completed', req.user.user_id, resolution_note || 'Refund processed');
    } else if (action === 'create_exchange') {
      const [[orig]] = await pool.query('SELECT * FROM orders WHERE order_id = ?', [rr.order_id]);
      const [insOrder] = await pool.execute(
        `INSERT INTO orders (customer_id, store_id, city_id, delivery_address_id, fulfillment_type, delivery_management_type,
           subtotal, delivery_fee, platform_fee, discount, grand_total, order_status, payment_status, notes)
         VALUES (?, ?, ?, ?, 'home_delivery', 'quickbasket', ?, 0, 0, ?, 0, 'confirmed', 'paid', ?)`,
        [orig.customer_id, orig.store_id, orig.city_id, orig.delivery_address_id, rr.refund_amount, rr.refund_amount, `Exchange replacement for Order #${rr.order_id} (Return #${rr.return_id})`]
      );
      const exchangeOrderId = insOrder.insertId;
      await pool.execute(
        "UPDATE return_requests SET status = 'replacement_dispatched', exchange_order_id = ?, resolved_by = ?, resolution_note = COALESCE(?, resolution_note) WHERE return_id = ?",
        [exchangeOrderId, req.user.user_id, resolution_note || `Replacement order #${exchangeOrderId}`, rr.return_id]
      );
      await recordReturnHistory(pool, rr.return_id, 'replacement_dispatched', req.user.user_id, `Replacement Order #${exchangeOrderId} created`);
    } else if (action === 'reject' || action === 'escalate') {
      const nextStatus = action === 'reject' ? 'rejected' : 'escalated';
      await pool.execute(
        'UPDATE return_requests SET status = ?, resolved_by = ?, resolution_note = COALESCE(?, resolution_note) WHERE return_id = ?',
        [nextStatus, req.user.user_id, resolution_note || null, rr.return_id]
      );
      await recordReturnHistory(pool, rr.return_id, nextStatus, req.user.user_id, resolution_note || `Marked ${nextStatus}`);
    } else {
      return errorResponse(res, 'Invalid admin resolution action', 400);
    }

    await pool.execute(
      `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, after_state)
       VALUES (?, ?, 'return_requests', ?, ?)`,
      [req.user.user_id, `return_${action}`, rr.return_id, JSON.stringify({ resolution_note })]
    );

    return successResponse(res, null, 'Return resolution applied');
  } catch (err) {
    logger.error('Admin resolve return error:', err);
    return errorResponse(res, err.message, err.statusCode || 500);
  }
});

router.post('/admin/policies', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { category_slug, policy_name, return_window_hours, exchange_allowed = 1, refund_allowed = 1, requires_photo = 1, food_safety_quarantine = 1, description } = req.body;
    if (!category_slug || !policy_name || !description) {
      return errorResponse(res, 'category_slug, policy_name, and description are required', 400);
    }
    await pool.execute(
      `INSERT INTO return_policies (category_slug, policy_name, return_window_hours, exchange_allowed, refund_allowed, requires_photo, food_safety_quarantine, description, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE policy_name = VALUES(policy_name), return_window_hours = VALUES(return_window_hours),
         exchange_allowed = VALUES(exchange_allowed), refund_allowed = VALUES(refund_allowed),
         requires_photo = VALUES(requires_photo), food_safety_quarantine = VALUES(food_safety_quarantine),
         description = VALUES(description)`,
      [category_slug, policy_name, return_window_hours || 24, exchange_allowed ? 1 : 0, refund_allowed ? 1 : 0, requires_photo ? 1 : 0, food_safety_quarantine ? 1 : 0, description]
    );
    return successResponse(res, null, 'Return policy saved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

module.exports = router;
