const PaymentService = require('../services/PaymentService');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

exports.createOrder = async (req, res) => {
  try {
    const { order_id } = req.body;
    if (!order_id) {
      return errorResponse(res, 'order_id is required', 400);
    }
    const result = await PaymentService.createOrder(order_id);
    return successResponse(res, result, 'Payment order created');
  } catch (error) {
    logger.error('Create payment order error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.verifyPayment = async (req, res) => {
  try {
    const result = await PaymentService.verifyPayment(req.body);
    return successResponse(res, result, 'Payment verified');
  } catch (error) {
    logger.error('Verify payment error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.initiatePayment = async (req, res) => {
  try {
    const { order_id, payment_method } = req.body;
    if (!order_id || !payment_method) {
      return errorResponse(res, 'Order ID and payment method are required', 400);
    }
    const result = await PaymentService.initiatePayment(order_id, payment_method);
    return successResponse(res, result, 'Payment initiated');
  } catch (error) {
    logger.error('Initiate payment error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.webhook = async (req, res) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const payload = req.body;
    await PaymentService.processPaymentWebhook(payload, signature);
    return successResponse(res, null, 'Webhook processed');
  } catch (error) {
    logger.error('Payment webhook error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.processRefund = async (req, res) => {
  try {
    const { order_id, reason } = req.body;
    if (!order_id) {
      return errorResponse(res, 'Order ID is required', 400);
    }
    const result = await PaymentService.processRefund(order_id, reason);
    logger.info(`Refund processed for order ${order_id}`);
    return successResponse(res, result, 'Refund initiated');
  } catch (error) {
    logger.error('Process refund error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};
