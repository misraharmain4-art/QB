const StoreService = require('../services/StoreService');
const StoreModel = require('../models/StoreModel');
const InventoryModel = require('../models/InventoryModel');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

const normalizeTime = (t, fallback) => {
  if (!t) return fallback;
  return t.length === 5 ? `${t}:00` : t;
};

exports.getNearbyStores = async (req, res) => {
  try {
    const rawLat = req.query.latitude ?? req.query.lat;
    const rawLng = req.query.longitude ?? req.query.lng;
    const { radius } = req.query;

    if (rawLat === undefined || rawLng === undefined) {
      return errorResponse(res, 'Latitude and longitude are required', 400);
    }

    const stores = await StoreService.findNearbyStores(
      parseFloat(rawLat),
      parseFloat(rawLng),
      radius ? parseFloat(radius) : 5
    );

    return successResponse(res, stores, 'Nearby stores retrieved');
  } catch (error) {
    logger.error('Get nearby stores error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.getStoreById = async (req, res) => {
  try {
    const { id } = req.params;
    const store = await StoreModel.findById(id);
    if (!store) {
      return errorResponse(res, 'Store not found', 404);
    }
    return successResponse(res, store, 'Store details retrieved');
  } catch (error) {
    logger.error('Get store error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.createStore = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const existing = await StoreModel.findByOwner(userId);
    if (existing) {
      return errorResponse(res, 'You already have a registered store', 409);
    }

    const {
      store_name,
      description,
      address_line,
      address,
      pincode,
      phone,
      city_id,
      area_id,
      latitude,
      longitude,
      opens_at,
      closes_at,
      delivery_radius_km,
      delivery_enabled,
      pickup_enabled,
      store_logo_url,
    } = req.body;

    const finalAddress = (address_line || address || '').trim();
    if (!store_name || !finalAddress || !pincode) {
      return errorResponse(res, 'Store name, address, and PIN code are required', 400);
    }

    const storeId = await StoreModel.create({
      owner_user_id: userId,
      city_id: city_id || 1,
      area_id: area_id || null,
      store_name: store_name.trim(),
      description: description || null,
      store_logo_url: store_logo_url || '/images/stores/fresh-mart.jpg',
      address_line: finalAddress,
      pincode: String(pincode).trim(),
      latitude: latitude ?? 17.385044,
      longitude: longitude ?? 78.486671,
      phone: phone || null,
      opens_at: normalizeTime(opens_at, '08:00:00'),
      closes_at: normalizeTime(closes_at, '22:00:00'),
      delivery_radius_km: delivery_radius_km ? parseFloat(delivery_radius_km) : 5,
      delivery_enabled: delivery_enabled === undefined ? true : Boolean(delivery_enabled),
      pickup_enabled: pickup_enabled === undefined ? true : Boolean(pickup_enabled),
    });

    const store = await StoreModel.findById(storeId);
    logger.info(`Store created: ${storeId} by user ${userId}`);
    return successResponse(res, store, 'Store created successfully', 201);
  } catch (error) {
    logger.error('Create store error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.updateStore = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.user_id;
    const userRole = req.user.role;

    const store = await StoreModel.findById(id);
    if (!store) {
      return errorResponse(res, 'Store not found', 404);
    }
    if (userRole !== 'admin' && store.owner_user_id !== userId) {
      return errorResponse(res, 'Unauthorized', 403);
    }

    const updatePayload = { ...req.body };
    if (updatePayload.opens_at) updatePayload.opens_at = normalizeTime(updatePayload.opens_at, store.opens_at);
    if (updatePayload.closes_at) updatePayload.closes_at = normalizeTime(updatePayload.closes_at, store.closes_at);
    if (updatePayload.delivery_enabled !== undefined) {
      updatePayload.delivery_enabled = updatePayload.delivery_enabled ? 1 : 0;
    }
    if (updatePayload.pickup_enabled !== undefined) {
      updatePayload.pickup_enabled = updatePayload.pickup_enabled ? 1 : 0;
    }

    await StoreModel.update(id, updatePayload);
    const updatedStore = await StoreModel.findById(id);

    logger.info(`Store updated: ${id}`);
    return successResponse(res, updatedStore, 'Store updated successfully');
  } catch (error) {
    logger.error('Update store error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.updateOperatingHours = async (req, res) => {
  try {
    const { id } = req.params;
    const { opens_at, closes_at } = req.body;
    await StoreModel.update(id, {
      opens_at: normalizeTime(opens_at, '08:00:00'),
      closes_at: normalizeTime(closes_at, '22:00:00'),
    });
    const store = await StoreModel.findById(id);
    return successResponse(res, store, 'Operating hours updated');
  } catch (error) {
    logger.error('Update operating hours error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.getMyStores = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const store = await StoreModel.findByOwner(userId);
    return successResponse(res, store, 'My stores retrieved');
  } catch (error) {
    logger.error('Get my stores error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.getStoreRevenue = async (req, res) => {
  try {
    const { id } = req.params;
    const { start_date, end_date } = req.query;

    const startDate = start_date || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const endDate = end_date || new Date();

    const revenue = await StoreService.getStoreRevenue(id, startDate, endDate);
    return successResponse(res, revenue, 'Store revenue retrieved');
  } catch (error) {
    logger.error('Get store revenue error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.getStores = async (req, res) => {
  try {
    const { city_id, lat, lng, sort, q, category, delivery_enabled, limit, page } = req.query;
    const parsedLat = lat !== undefined && lat !== '' ? parseFloat(lat) : undefined;
    const parsedLng = lng !== undefined && lng !== '' ? parseFloat(lng) : undefined;
    const result = await StoreModel.list({
      cityId: city_id ? parseInt(city_id, 10) : undefined,
      lat: Number.isFinite(parsedLat) ? parsedLat : undefined,
      lng: Number.isFinite(parsedLng) ? parsedLng : undefined,
      sortBy: sort || 'distance',
      q: q || undefined,
      category: category || undefined,
      deliveryEnabled: delivery_enabled === '1' || delivery_enabled === 'true',
      limit: limit ? parseInt(limit, 10) : 20,
      page: page ? parseInt(page, 10) : 1,
    });

    return successResponse(res, result.rows || result, 'Stores retrieved');
  } catch (error) {
    logger.error('Get stores error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.getStoreProducts = async (req, res) => {
  try {
    const { id } = req.params;
    const { category, q, search, include_unlisted, limit, page } = req.query;
    const result = await InventoryModel.listByStore(id, {
      categorySlug: category || undefined,
      q: q || search || undefined,
      includeUnlisted: include_unlisted === '1' || include_unlisted === 'true',
      limit: limit ? parseInt(limit, 10) : 48,
      page: page ? parseInt(page, 10) : 1,
    });

    return successResponse(
      res,
      { items: result.rows, total: result.total, page: result.page, pages: result.pages },
      'Store products retrieved'
    );
  } catch (error) {
    logger.error('Get store products error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};
