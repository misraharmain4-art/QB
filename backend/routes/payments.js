const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { authenticate, authorize } = require('../middleware/auth');

router.post('/create-order', authenticate, paymentController.createOrder);
router.post('/verify', authenticate, paymentController.verifyPayment);
router.post('/initiate', authenticate, paymentController.initiatePayment);
router.post('/webhook', paymentController.webhook);
router.post('/refund', authenticate, authorize('admin'), paymentController.processRefund);

module.exports = router;
