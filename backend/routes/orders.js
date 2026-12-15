const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const OrderService = require('../services/OrderService');
const { pool } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');
const { successResponse, errorResponse } = require('../utils/apiResponse');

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
