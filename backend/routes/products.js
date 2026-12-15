const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const { haversineDistance } = require('../utils/geoHelper');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

router.get('/', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit || '100', 10), 200);
    const q = req.query.q;
    const params = [];
    let where = 'p.is_active = 1';
    if (q) {
      where += ' AND (p.name LIKE ? OR p.brand LIKE ?)';
      params.push(`%${q}%`, `%${q}%`);
    }
    const [products] = await pool.execute(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       LEFT JOIN categories c ON c.category_id = p.category_id
       WHERE ${where}
       ORDER BY p.name ASC
       LIMIT ${limit}`,
      params
    );
    return successResponse(res, { products, total: products.length }, 'Products retrieved');
  } catch (err) {
    logger.error('Get products error:', err);
    return errorResponse(res, err.message, 500);
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const storeId = req.query.store;

    const [prodRows] = await pool.execute(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       LEFT JOIN categories c ON c.category_id = p.category_id
       WHERE p.product_id = ? LIMIT 1`,
      [id]
    );
    const product = prodRows[0];
    if (!product) {
      return errorResponse(res, 'Product not found', 404);
    }

    let inventory = null;
    let freshness = null;
    if (storeId) {
      const [invRows] = await pool.execute(
        `SELECT si.*, s.store_name
         FROM store_inventory si
         JOIN stores s ON s.store_id = si.store_id
         WHERE si.product_id = ? AND si.store_id = ? AND si.is_listed = 1
         LIMIT 1`,
        [id, storeId]
      );
      inventory = invRows[0] || null;
      if (inventory?.unit_label) {
        product.unit_label = inventory.unit_label;
      }
      try {
        const [[batchInfo]] = await pool.execute(
          `SELECT MIN(expiry_date) AS earliest_expiry,
                  COALESCE(SUM(available_qty), 0) AS valid_batch_qty
           FROM inventory_batches
           WHERE store_id = ? AND product_id = ? AND status NOT IN ('expired','disposed')
             AND expiry_date >= CURDATE() AND available_qty > 0`,
          [storeId, id]
        );
        if (batchInfo?.earliest_expiry) {
          freshness = {
            earliest_expiry: batchInfo.earliest_expiry,
            valid_batch_qty: Number(batchInfo.valid_batch_qty || 0),
          };
        }
      } catch {
        /* optional batch table */
      }
    }

    const lat = req.query.lat !== undefined ? parseFloat(req.query.lat) : null;
    const lng = req.query.lng !== undefined ? parseFloat(req.query.lng) : null;
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);

    const [storeRows] = await pool.execute(
      `SELECT si.inventory_id, si.store_id, si.price, si.quantity_available, si.availability_status, si.unit_label,
              s.store_name, s.store_logo_url, s.address_line, s.avg_rating, s.latitude, s.longitude
       FROM store_inventory si
       JOIN stores s ON s.store_id = si.store_id
       WHERE si.product_id = ? AND si.is_listed = 1 AND s.approval_status = 'approved' AND s.is_active = 1
       ORDER BY si.price ASC`,
      [id]
    );

    const stores = storeRows.map((s) => ({
      ...s,
      distance_km: hasCoords
        ? parseFloat(haversineDistance(lat, lng, Number(s.latitude), Number(s.longitude)).toFixed(2))
        : null,
    }));
    if (hasCoords) {
      stores.sort((a, b) => a.distance_km - b.distance_km);
    }

    return successResponse(res, { product, inventory, freshness, stores }, 'Product details retrieved');
  } catch (err) {
    logger.error('Get product detail error:', err);
    return errorResponse(res, err.message, 500);
  }
});

module.exports = router;
