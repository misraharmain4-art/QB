const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const OrderService = require('../services/OrderService');
const CartModel = require('../models/CartModel');
const { pool } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');
const { successResponse, errorResponse } = require('../utils/apiResponse');

// Smart Reorder Suggestions (frequently purchased items + suggested quantity)
router.get('/smart/suggestions', authenticate, authorize('customer'), async (req, res) => {
  try {
    const [suggestions] = await pool.execute(
      `SELECT oi.product_id, oi.product_name_snapshot AS name,
              ROUND(AVG(oi.quantity)) AS suggested_qty,
              COUNT(*) AS times_ordered,
              MAX(o.created_at) AS last_ordered_at,
              p.image_url, p.unit,
              (SELECT si.inventory_id FROM store_inventory si
               JOIN stores s ON s.store_id = si.store_id
               WHERE si.product_id = oi.product_id AND si.is_listed = 1 AND si.quantity_available > 0 AND s.approval_status = 'approved'
               ORDER BY si.price ASC LIMIT 1) AS inventory_id,
              (SELECT si.price FROM store_inventory si
               JOIN stores s ON s.store_id = si.store_id
               WHERE si.product_id = oi.product_id AND si.is_listed = 1 AND si.quantity_available > 0 AND s.approval_status = 'approved'
               ORDER BY si.price ASC LIMIT 1) AS price
       FROM order_items oi
       JOIN orders o ON o.order_id = oi.order_id
       JOIN products p ON p.product_id = oi.product_id
       WHERE o.customer_id = ? AND o.order_status != 'cancelled'
       GROUP BY oi.product_id, oi.product_name_snapshot, p.image_url, p.unit
       ORDER BY times_ordered DESC, last_ordered_at DESC
       LIMIT 10`,
      [req.user.user_id]
    );
    return successResponse(res, { suggestions: suggestions.filter((s) => s.inventory_id) }, 'Smart reorder suggestions');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

// One-click Reorder from past order
router.post('/:id/reorder', authenticate, authorize('customer'), async (req, res) => {
  try {
    const [items] = await pool.execute(
      `SELECT oi.inventory_id, oi.quantity
       FROM order_items oi
       JOIN orders o ON o.order_id = oi.order_id
       WHERE oi.order_id = ? AND o.customer_id = ?`,
      [req.params.id, req.user.user_id]
    );
    if (!items.length) return errorResponse(res, 'Order not found', 404);
    await CartModel.deleteByCustomer(req.user.user_id);
    let added = 0;
    for (const it of items) {
      try {
        await CartModel.addItem(req.user.user_id, it.inventory_id, it.quantity);
        added++;
      } catch {
        /* ignore out-of-stock item cleanly */
      }
    }
    const cart = await CartModel.getCartWithDetails(req.user.user_id);
    return successResponse(res, { added, cart }, `Added ${added} item(s) to cart`);
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

// Coupon preview/validation
router.post('/validate-coupon', authenticate, authorize('customer'), async (req, res) => {
  try {
    const { coupon_code, subtotal } = req.body;
    const { coupon, discount } = await OrderService.validateCoupon(pool, coupon_code, Number(subtotal || 0));
    return successResponse(res, { valid: true, code: coupon?.code, discount }, 'Coupon applied');
  } catch (err) {
    return errorResponse(res, err.message, err.statusCode || 400);
  }
});

// Customer routes
router.post('/', authenticate, authorize('customer'), orderController.createOrder);
router.get('/', authenticate, authorize('customer'), orderController.getMyOrders);
router.get('/my', authenticate, authorize('customer'), orderController.getMyOrders);
router.get('/store/:store_id', authenticate, authorize('shopkeeper', 'admin'), orderController.getStoreOrders);
router.get('/:id', authenticate, orderController.getOrderById);
router.post('/:id/cancel', authenticate, authorize('customer', 'admin'), orderController.cancelOrder);
router.put('/:id/status', authenticate, authorize('shopkeeper', 'delivery_partner', 'admin'), orderController.updateOrderStatus);

module.exports = router;
