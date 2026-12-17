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

// ── Neighborhood Zero-Waste & Fresh Deals (never returns expired stock) ──────
router.get('/deals/neighborhood', async (_req, res) => {
  try {
    const [zeroWaste] = await pool.execute(
      `SELECT b.batch_id, b.batch_number, b.expiry_date, DATEDIFF(b.expiry_date, CURDATE()) AS days_left,
              b.available_qty, b.near_expiry_discount_pct,
              si.inventory_id, si.price AS original_price,
              ROUND(si.price * (1 - COALESCE(NULLIF(b.near_expiry_discount_pct, 0), 15) / 100), 2) AS deal_price,
              p.product_id, p.name, p.brand, p.unit, p.image_url, c.name AS category_name,
              s.store_id, s.store_name
       FROM inventory_batches b
       JOIN products p ON p.product_id = b.product_id
       JOIN categories c ON c.category_id = p.category_id
       JOIN stores s ON s.store_id = b.store_id
       JOIN store_inventory si ON si.store_id = b.store_id AND si.product_id = b.product_id
       WHERE b.status NOT IN ('expired','disposed')
         AND b.expiry_date >= CURDATE()
         AND DATEDIFF(b.expiry_date, CURDATE()) <= 15
         AND b.available_qty > 0
         AND si.is_listed = 1
         AND s.approval_status = 'approved'
       ORDER BY b.expiry_date ASC
       LIMIT 16`
    );

    const [freshArrivals] = await pool.execute(
      `SELECT si.inventory_id, si.store_id, si.price, si.quantity_available, si.unit_label, si.availability_status,
              p.product_id, p.name, p.brand, p.unit, p.image_url, p.avg_rating, p.review_count,
              s.store_name, c.name AS category_name
       FROM store_inventory si
       JOIN products p ON p.product_id = si.product_id
       JOIN stores s ON s.store_id = si.store_id
       JOIN categories c ON c.category_id = p.category_id
       WHERE si.is_listed = 1 AND si.availability_status != 'out_of_stock' AND s.approval_status = 'approved'
       ORDER BY si.updated_at DESC
       LIMIT 12`
    );

    return successResponse(res, { zero_waste_deals: zeroWaste, fresh_arrivals: freshArrivals }, 'Neighborhood deals retrieved');
  } catch (err) {
    logger.error('Neighborhood deals error:', err);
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
    let freshnessPassport = null;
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
        const [[batch]] = await pool.execute(
          `SELECT batch_id, batch_number, mfg_date, expiry_date, last_verified_at, supplier_name,
                  available_qty, DATEDIFF(expiry_date, CURDATE()) AS days_left
           FROM inventory_batches
           WHERE store_id = ? AND product_id = ? AND status NOT IN ('expired','disposed')
             AND expiry_date >= CURDATE() AND available_qty > 0
           ORDER BY expiry_date ASC LIMIT 1`,
          [storeId, id]
        );
        if (batch) {
          const d = Number(batch.days_left);
          const indicator =
            d < 0 ? 'Expired' : d <= 7 ? 'Near Expiry' : d <= 15 ? 'Freshness Check Recommended' : 'Fresh';
          freshness = {
            earliest_expiry: batch.expiry_date,
            valid_batch_qty: Number(batch.available_qty || 0),
          };
          freshnessPassport = {
            product_name: product.name,
            store_name: inventory?.store_name || null,
            batch_number: batch.batch_number,
            mfg_date: batch.mfg_date,
            expiry_date: batch.expiry_date,
            days_left: d,
            freshness_status: indicator,
            last_verified_at: batch.last_verified_at,
            supplier_name: batch.supplier_name,
            storage_instructions: product.storage_instructions || null,
            ingredients: product.ingredients || null,
          };
        }
      } catch {
        /* optional batch table */
      }
    }

    let returnPolicy = null;
    try {
      const [polRows] = await pool.execute(
        "SELECT * FROM return_policies WHERE (category_slug = ? OR category_slug = 'default') AND is_active = 1 ORDER BY IF(category_slug = ?, 0, 1) LIMIT 1",
        [product.category_slug || 'default', product.category_slug || 'default']
      );
      returnPolicy = polRows[0] || null;
    } catch { /* ignore */ }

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

    return successResponse(res, { product, inventory, freshness, freshness_passport: freshnessPassport, return_policy: returnPolicy, stores }, 'Product details retrieved');
  } catch (err) {
    logger.error('Get product detail error:', err);
    return errorResponse(res, err.message, 500);
  }
});

module.exports = router;
