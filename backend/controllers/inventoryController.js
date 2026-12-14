const InventoryModel = require('../models/InventoryModel');
const StoreModel = require('../models/StoreModel');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

async function verifyStoreOwnership(req, storeId) {
  if (req.user.role === 'admin') return true;
  const store = await StoreModel.findById(storeId);
  if (!store) throw Object.assign(new Error('Store not found'), { statusCode: 404 });
  if (store.owner_user_id !== req.user.user_id) {
    throw Object.assign(new Error('Unauthorized'), { statusCode: 403 });
  }
  return true;
}

exports.getStoreInventory = async (req, res) => {
  try {
    const storeId = req.params.store_id || req.params.id;
    const { category, q, search, in_stock, include_unlisted, limit, page } = req.query;

    const result = await InventoryModel.listByStore(storeId, {
      categorySlug: category || undefined,
      q: q || search || undefined,
      inStockOnly: in_stock === 'true',
      includeUnlisted: include_unlisted === 'true' || include_unlisted === '1',
      limit: limit ? parseInt(limit, 10) : 100,
      page: page ? parseInt(page, 10) : 1,
    });

    return successResponse(res, { items: result.rows, total: result.total }, 'Inventory retrieved');
  } catch (error) {
    logger.error('Get inventory error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.createInventoryItem = async (req, res) => {
  try {
    const storeId = req.params.id || req.body.store_id;
    if (!storeId) {
      return errorResponse(res, 'store_id is required', 400);
    }

    await verifyStoreOwnership(req, storeId);

    const productId = req.body.product_id ?? req.body.productId;
    const price = req.body.price;
    const quantity = req.body.quantity_available ?? req.body.stock_quantity ?? req.body.quantity;
    const unitLabel = req.body.unit_label ?? req.body.unitLabel;
    const isListed = req.body.is_listed ?? req.body.isListed ?? true;

    if (!productId || price === undefined || quantity === undefined) {
      return errorResponse(res, 'product_id, price, and quantity_available are required', 400);
    }

    const existing = await InventoryModel.findByStoreAndProduct(storeId, productId);
    if (existing) {
      return errorResponse(res, 'This product is already in your store inventory', 409);
    }

    const inventoryId = await InventoryModel.create(storeId, {
      productId: Number(productId),
      price: parseFloat(price),
      quantity: parseInt(quantity, 10),
      unitLabel,
      isListed,
    });

    const item = await InventoryModel.findById(inventoryId);
    logger.info(`Inventory item created: ${inventoryId}`);
    return successResponse(res, item, 'Inventory item created', 201);
  } catch (error) {
    logger.error('Create inventory error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.updateInventoryItem = async (req, res) => {
  try {
    const invId = req.params.invId || req.params.id;
    const existing = await InventoryModel.findById(invId);
    if (!existing) {
      return errorResponse(res, 'Inventory item not found', 404);
    }

    await verifyStoreOwnership(req, existing.store_id);

    const quantity = req.body.quantity_available ?? req.body.stock_quantity ?? req.body.quantity;
    await InventoryModel.update(invId, {
      price: req.body.price !== undefined ? parseFloat(req.body.price) : undefined,
      quantity: quantity !== undefined ? parseInt(quantity, 10) : undefined,
      unitLabel: req.body.unit_label ?? req.body.unitLabel,
      isListed: req.body.is_listed ?? req.body.isListed,
    });

    const item = await InventoryModel.findById(invId);
    logger.info(`Inventory item updated: ${invId}`);
    return successResponse(res, item, 'Inventory item updated');
  } catch (error) {
    logger.error('Update inventory error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.updateStock = async (req, res) => {
  try {
    const invId = req.params.invId || req.params.id;
    const quantity = req.body.quantity_available ?? req.body.stock_quantity ?? req.body.quantity;

    if (quantity === undefined || quantity < 0) {
      return errorResponse(res, 'Valid stock quantity is required', 400);
    }

    const existing = await InventoryModel.findById(invId);
    if (!existing) {
      return errorResponse(res, 'Inventory item not found', 404);
    }
    await verifyStoreOwnership(req, existing.store_id);

    await InventoryModel.update(invId, { quantity: parseInt(quantity, 10) });
    const item = await InventoryModel.findById(invId);
    logger.info(`Stock updated: ${invId} to ${quantity}`);
    return successResponse(res, item, 'Stock updated');
  } catch (error) {
    logger.error('Update stock error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.deleteInventoryItem = async (req, res) => {
  try {
    const invId = req.params.invId || req.params.id;
    const existing = await InventoryModel.findById(invId);
    if (!existing) {
      return errorResponse(res, 'Inventory item not found', 404);
    }
    await verifyStoreOwnership(req, existing.store_id);

    await InventoryModel.delete(invId);
    logger.info(`Inventory item deleted: ${invId}`);
    return successResponse(res, null, 'Inventory item deleted');
  } catch (error) {
    logger.error('Delete inventory error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.bulkUpdateStock = async (req, res) => {
  try {
    const { updates } = req.body;
    if (!Array.isArray(updates) || updates.length === 0) {
      return errorResponse(res, 'Updates array is required', 400);
    }

    for (const update of updates) {
      const qty = update.quantity_available ?? update.stock_quantity;
      if (update.inventory_id && qty !== undefined) {
        await InventoryModel.update(update.inventory_id, { quantity: parseInt(qty, 10) });
      }
    }

    logger.info(`Bulk stock update completed: ${updates.length} items`);
    return successResponse(res, null, 'Stock updated successfully');
  } catch (error) {
    logger.error('Bulk update stock error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};
