const OrderService = require('../services/OrderService');
const OrderModel = require('../models/OrderModel');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

exports.createOrder = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const result = await OrderService.createOrderFromCart(userId, req.body);

    logger.info(`Order created: ${result.order_id}`);
    return successResponse(res, result, 'Order created successfully', 201);
  } catch (error) {
    logger.error('Create order error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.getMyOrders = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const { status, page, limit } = req.query;

    const result = await OrderModel.listForCustomer(userId, {
      status: status || undefined,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
    });

    return successResponse(res, { orders: result.rows, total: result.total }, 'Orders retrieved');
  } catch (error) {
    logger.error('Get orders error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.getOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.user_id;
    const userRole = req.user.role;

    const order = await OrderModel.getOrderWithDetails(id);
    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    if (userRole === 'customer' && order.customer_id !== userId) {
      return errorResponse(res, 'Unauthorized', 403);
    }
    if (userRole === 'shopkeeper' && order.owner_user_id !== userId) {
      return errorResponse(res, 'Unauthorized', 403);
    }
    if (userRole === 'delivery_partner' && order.delivery_partner_id !== userId) {
      return errorResponse(res, 'Unauthorized', 403);
    }

    return successResponse(res, order, 'Order details retrieved');
  } catch (error) {
    logger.error('Get order error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const userId = req.user.user_id;

    if (!status) {
      return errorResponse(res, 'Status is required', 400);
    }

    const order = await OrderService.updateOrderStatus(id, status, userId);
    logger.info(`Order ${id} status updated to ${status}`);
    return successResponse(res, order, 'Order status updated');
  } catch (error) {
    logger.error('Update order status error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.cancelOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.user_id;
    const { reason } = req.body || {};

    const order = await OrderModel.findById(id);
    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }
    if (order.customer_id !== userId && req.user.role !== 'admin') {
      return errorResponse(res, 'Unauthorized', 403);
    }

    if (!['placed', 'confirmed'].includes(order.order_status)) {
      return errorResponse(res, 'Order cannot be cancelled at this stage', 400);
    }

    await OrderService.updateOrderStatus(id, 'cancelled', userId, reason || 'Cancelled by customer');
    logger.info(`Order ${id} cancelled by user ${userId}`);
    return successResponse(res, null, 'Order cancelled successfully');
  } catch (error) {
    logger.error('Cancel order error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.getStoreOrders = async (req, res) => {
  try {
    const storeId = req.params.store_id || req.query.store_id;
    const { status, page, limit } = req.query;

    if (!storeId) {
      return errorResponse(res, 'Store ID is required', 400);
    }

    const result = await OrderModel.listForStore(storeId, {
      status: status || undefined,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 30,
    });

    return successResponse(res, { orders: result.rows, total: result.total }, 'Store orders retrieved');
  } catch (error) {
    logger.error('Get store orders error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};
