const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { authenticate, authorize } = require('../middleware/auth');

// Customer routes
router.post('/', authenticate, authorize('customer'), orderController.createOrder);
router.get('/', authenticate, authorize('customer'), orderController.getMyOrders);
router.get('/my', authenticate, authorize('customer'), orderController.getMyOrders);
router.get('/store/:store_id', authenticate, authorize('shopkeeper', 'admin'), orderController.getStoreOrders);
router.get('/:id', authenticate, orderController.getOrderById);
router.post('/:id/cancel', authenticate, authorize('customer', 'admin'), orderController.cancelOrder);
router.put('/:id/status', authenticate, authorize('shopkeeper', 'delivery_partner', 'admin'), orderController.updateOrderStatus);

module.exports = router;
