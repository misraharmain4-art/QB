const CartModel = require('../models/CartModel');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

exports.getCart = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const cart = await CartModel.getCartWithDetails(userId);
    return successResponse(res, cart, 'Cart retrieved');
  } catch (error) {
    logger.error('Get cart error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.addToCart = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const { inventory_id, quantity = 1 } = req.body;

    if (!inventory_id || quantity < 1) {
      return errorResponse(res, 'Valid inventory_id and quantity are required', 400);
    }

    const cart = await CartModel.addItem(userId, inventory_id, quantity);
    logger.info(`Item added to cart: user ${userId}, inventory ${inventory_id}`);
    return successResponse(res, cart, 'Item added to cart');
  } catch (error) {
    logger.error('Add to cart error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.updateCartItem = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const { id } = req.params;
    const { quantity } = req.body;

    if (!quantity || quantity < 1) {
      return errorResponse(res, 'Valid quantity is required', 400);
    }

    await CartModel.updateQuantity(id, quantity, userId);
    const cart = await CartModel.getCartWithDetails(userId);
    return successResponse(res, cart, 'Cart updated');
  } catch (error) {
    logger.error('Update cart error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.removeFromCart = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const { id } = req.params;

    await CartModel.removeItem(id, userId);
    const cart = (await CartModel.getCartWithDetails(userId)) || { items: [] };
    logger.info(`Item removed from cart: ${id}`);
    return successResponse(res, cart, 'Item removed from cart');
  } catch (error) {
    logger.error('Remove from cart error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.clearCart = async (req, res) => {
  try {
    const userId = req.user.user_id;
    await CartModel.deleteByCustomer(userId);
    logger.info(`Cart cleared: user ${userId}`);
    return successResponse(res, [], 'Cart cleared');
  } catch (error) {
    logger.error('Clear cart error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};
