const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const StoreModel = require('../models/StoreModel');
const OrderModel = require('../models/OrderModel');
const InventoryModel = require('../models/InventoryModel');
const OrderService = require('../services/OrderService');
const ExpiryService = require('../services/ExpiryService');
const { authenticate, authorize } = require('../middleware/auth');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

router.use(authenticate, authorize('shopkeeper'));

async function getMyStore(userId) {
  return StoreModel.findByOwner(userId);
}

async function verifyStoreOrder(req, orderId) {
  const store = await getMyStore(req.user.user_id);
  if (!store) throw Object.assign(new Error('Store not found'), { statusCode: 404 });
  const order = await OrderModel.getOrderWithDetails(orderId);
  if (!order) throw Object.assign(new Error('Order not found'), { statusCode: 404 });
  if (order.store_id !== store.store_id) {
    throw Object.assign(new Error('Unauthorized'), { statusCode: 403 });
  }
  return { store, order };
}

router.get('/store', async (req, res) => {
  try {
    const store = await getMyStore(req.user.user_id);
    return successResponse(res, store, store ? 'Store retrieved' : 'No store registered yet');
  } catch (err) {
    logger.error('Shopkeeper get store error:', err);
    return errorResponse(res, err.message, 500);
  }
});

router.post('/products', async (req, res) => {
  try {
    const store = await getMyStore(req.user.user_id);
    if (!store) return errorResponse(res, 'Register a store first', 400);

    const { category_id, name, brand, sku, unit, description, image_url, price, quantity_available, batch_number, mfg_date, expiry_date } = req.body;
    if (!category_id || !name || !unit || price === undefined || quantity_available === undefined) {
      return errorResponse(res, 'category_id, name, unit, price, and quantity_available are required', 400);
    }

    const [prodRes] = await pool.execute(
      `INSERT INTO products (category_id, name, brand, sku, unit, description, image_url, is_active, approval_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'pending')`,
      [category_id, name, brand || null, sku || null, unit, description || null, image_url || null]
    );
    const productId = prodRes.insertId;
    const invId = await InventoryModel.create(store.store_id, {
      productId,
      price: parseFloat(price),
      quantity: parseInt(quantity_available, 10),
      unitLabel: unit,
      isListed: true,
    });

    if (batch_number && expiry_date) {
      const daysLeft = Math.ceil((new Date(expiry_date) - new Date()) / (1000 * 60 * 60 * 24));
      const status = ExpiryService.classifyDaysLeft(daysLeft);
      await pool.execute(
        `INSERT INTO inventory_batches
           (store_id, inventory_id, product_id, batch_number, mfg_date, expiry_date, selling_price, received_qty, available_qty, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [store.store_id, invId, productId, batch_number, mfg_date || null, expiry_date, parseFloat(price), parseInt(quantity_available, 10), parseInt(quantity_available, 10), status]
      );
    }

    return successResponse(res, { product_id: productId, inventory_id: invId, approval_status: 'pending' }, 'Product submitted for approval', 201);
  } catch (err) {
    logger.error('Shopkeeper submit product error:', err);
    return errorResponse(res, err.message, 500);
  }
});

router.get('/dashboard/summary', async (req, res) => {
  try {
    const store = await getMyStore(req.user.user_id);
    if (!store) {
      return successResponse(res, {
        today_sales: 0,
        monthly_revenue: 0,
        pending_orders: 0,
        completed_orders: 0,
        total_orders: 0,
        cancelled_orders: 0,
        total_products: 0,
        low_stock_count: 0,
      }, 'Dashboard summary');
    }

    const [[orderStats]] = await pool.execute(
      `SELECT
         COALESCE(SUM(CASE WHEN DATE(created_at) = CURDATE() AND order_status = 'delivered' THEN grand_total ELSE 0 END), 0) AS today_sales,
         COALESCE(SUM(CASE WHEN MONTH(created_at) = MONTH(CURDATE()) AND YEAR(created_at) = YEAR(CURDATE()) AND order_status = 'delivered' THEN grand_total ELSE 0 END), 0) AS monthly_revenue,
         SUM(CASE WHEN order_status IN ('placed','confirmed','preparing','ready') THEN 1 ELSE 0 END) AS pending_orders,
         SUM(CASE WHEN order_status = 'delivered' THEN 1 ELSE 0 END) AS completed_orders,
         COUNT(*) AS total_orders,
         SUM(CASE WHEN order_status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_orders
       FROM orders WHERE store_id = ?`,
      [store.store_id]
    );

    const [[invStats]] = await pool.execute(
      `SELECT
         COUNT(*) AS total_products,
         SUM(CASE WHEN availability_status IN ('low_stock','out_of_stock') THEN 1 ELSE 0 END) AS low_stock_count
       FROM store_inventory WHERE store_id = ?`,
      [store.store_id]
    );

    return successResponse(res, {
      today_sales: Number(orderStats.today_sales || 0),
      monthly_revenue: Number(orderStats.monthly_revenue || 0),
      pending_orders: Number(orderStats.pending_orders || 0),
      completed_orders: Number(orderStats.completed_orders || 0),
      total_orders: Number(orderStats.total_orders || 0),
      cancelled_orders: Number(orderStats.cancelled_orders || 0),
      total_products: Number(invStats.total_products || 0),
      low_stock_count: Number(invStats.low_stock_count || 0),
    }, 'Dashboard summary');
  } catch (err) {
    logger.error('Shopkeeper dashboard summary error:', err);
    return errorResponse(res, err.message, 500);
  }
});

router.get('/orders', async (req, res) => {
  try {
    const store = await getMyStore(req.user.user_id);
    if (!store) return successResponse(res, { orders: [], total: 0 }, 'No store yet');

    const { status, page, limit } = req.query;
    const result = await OrderModel.listForStore(store.store_id, {
      status: status || undefined,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 30,
    });
    return successResponse(res, { orders: result.rows, total: result.total }, 'Orders retrieved');
  } catch (err) {
    logger.error('Shopkeeper orders error:', err);
    return errorResponse(res, err.message, 500);
  }
});

router.get('/orders/:orderId', async (req, res) => {
  try {
    const { order } = await verifyStoreOrder(req, req.params.orderId);
    return successResponse(res, order, 'Order details retrieved');
  } catch (err) {
    logger.error('Shopkeeper order detail error:', err);
    return errorResponse(res, err.message, err.statusCode || 500);
  }
});

router.patch('/orders/:orderId/accept', async (req, res) => {
  try {
    await verifyStoreOrder(req, req.params.orderId);
    const updated = await OrderService.updateOrderStatus(req.params.orderId, 'confirmed', req.user.user_id);
    return successResponse(res, updated, 'Order accepted');
  } catch (err) {
    return errorResponse(res, err.message, err.statusCode || 500);
  }
});

router.patch('/orders/:orderId/reject', async (req, res) => {
  try {
    await verifyStoreOrder(req, req.params.orderId);
    const updated = await OrderService.updateOrderStatus(
      req.params.orderId,
      'cancelled',
      req.user.user_id,
      req.body?.reason || 'Rejected by store'
    );
    return successResponse(res, updated, 'Order rejected');
  } catch (err) {
    return errorResponse(res, err.message, err.statusCode || 500);
  }
});

router.patch('/orders/:orderId/status', async (req, res) => {
  try {
    await verifyStoreOrder(req, req.params.orderId);
    const { status } = req.body;
    if (!status) return errorResponse(res, 'status is required', 400);
    const updated = await OrderService.updateOrderStatus(req.params.orderId, status, req.user.user_id);
    return successResponse(res, updated, 'Order status updated');
  } catch (err) {
    return errorResponse(res, err.message, err.statusCode || 500);
  }
});

router.patch('/orders/:orderId/collected', async (req, res) => {
  try {
    const { order } = await verifyStoreOrder(req, req.params.orderId);
    if (order.fulfillment_type !== 'self_pickup') {
      return errorResponse(res, 'Only self-pickup orders can be marked collected', 400);
    }
    const updated = await OrderService.updateOrderStatus(req.params.orderId, 'delivered', req.user.user_id);
    return successResponse(res, updated, 'Order marked collected');
  } catch (err) {
    return errorResponse(res, err.message, err.statusCode || 500);
  }
});

router.get('/inventory/low-stock', async (req, res) => {
  try {
    const store = await getMyStore(req.user.user_id);
    if (!store) return successResponse(res, { items: [] }, 'No store yet');
    const items = await InventoryModel.lowStock(store.store_id);
    return successResponse(res, { items }, 'Low stock items retrieved');
  } catch (err) {
    logger.error('Shopkeeper low stock error:', err);
    return errorResponse(res, err.message, 500);
  }
});

router.get('/finance/summary', async (req, res) => {
  try {
    const store = await getMyStore(req.user.user_id);
    const [[cfgRow]] = await pool.execute(
      "SELECT config_value FROM platform_config WHERE config_key = 'platform_commission_rate'"
    );
    const commissionRate = cfgRow ? parseFloat(cfgRow.config_value) : 5;

    if (!store) {
      return successResponse(res, {
        total_earnings: 0,
        month_earnings: 0,
        pending_settlement: 0,
        settled_amount: 0,
        commission_rate: commissionRate,
        total_commission: 0,
        net_payout: 0,
      }, 'Finance summary');
    }

    const [[rev]] = await pool.execute(
      `SELECT
         COALESCE(SUM(subtotal), 0) AS total_earnings,
         COALESCE(SUM(CASE WHEN MONTH(created_at) = MONTH(CURDATE()) AND YEAR(created_at) = YEAR(CURDATE()) THEN subtotal ELSE 0 END), 0) AS month_earnings
       FROM orders WHERE store_id = ? AND order_status = 'delivered'`,
      [store.store_id]
    );
    const [[comm]] = await pool.execute(
      `SELECT COALESCE(SUM(c.commission_amount), 0) AS total_commission
       FROM commissions c
       JOIN orders o ON o.order_id = c.order_id
       WHERE c.store_id = ? AND o.order_status = 'delivered'`,
      [store.store_id]
    );
    const [[settle]] = await pool.execute(
      `SELECT
         COALESCE(SUM(CASE WHEN settlement_status = 'pending' THEN amount ELSE 0 END), 0) AS pending_settlement,
         COALESCE(SUM(CASE WHEN settlement_status = 'completed' THEN amount ELSE 0 END), 0) AS settled_amount
       FROM settlements WHERE beneficiary_type = 'shopkeeper' AND beneficiary_id = ?`,
      [req.user.user_id]
    );

    const totalEarnings = Number(rev.total_earnings || 0);
    const totalCommission = Number(comm.total_commission || 0);
    return successResponse(res, {
      total_earnings: totalEarnings,
      month_earnings: Number(rev.month_earnings || 0),
      pending_settlement: Number(settle.pending_settlement || 0),
      settled_amount: Number(settle.settled_amount || 0),
      commission_rate: commissionRate,
      total_commission: totalCommission,
      net_payout: Math.max(0, totalEarnings - totalCommission),
    }, 'Finance summary');
  } catch (err) {
    logger.error('Shopkeeper finance summary error:', err);
    return errorResponse(res, err.message, 500);
  }
});

router.get('/finance/transactions', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit || '20', 10), 100);
    const [transactions] = await pool.execute(
      `SELECT * FROM financial_transactions
       WHERE beneficiary_type = 'shopkeeper' AND beneficiary_id = ?
       ORDER BY created_at DESC LIMIT ${limit}`,
      [req.user.user_id]
    );
    return successResponse(res, { transactions }, 'Transactions retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.get('/finance/settlements', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit || '10', 10), 100);
    const [settlements] = await pool.execute(
      `SELECT * FROM settlements
       WHERE beneficiary_type = 'shopkeeper' AND beneficiary_id = ?
       ORDER BY created_at DESC LIMIT ${limit}`,
      [req.user.user_id]
    );
    return successResponse(res, { settlements }, 'Settlements retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.get('/finance/report', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT transaction_id, order_id, transaction_type, amount, status, reference_id, created_at
       FROM financial_transactions
       WHERE beneficiary_type = 'shopkeeper' AND beneficiary_id = ?
       ORDER BY created_at DESC`,
      [req.user.user_id]
    );
    const header = 'transaction_id,order_id,transaction_type,amount,status,reference_id,created_at';
    const lines = rows.map((r) =>
      [r.transaction_id, r.order_id, r.transaction_type, r.amount, r.status, r.reference_id || '', r.created_at.toISOString()].join(',')
    );
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="shopkeeper-finance-report.csv"');
    return res.send([header, ...lines].join('\n'));
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

module.exports = router;
