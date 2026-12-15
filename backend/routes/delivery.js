const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const OrderModel = require('../models/OrderModel');
const OrderService = require('../services/OrderService');
const { authenticate, authorize } = require('../middleware/auth');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

router.use(authenticate, authorize('delivery_partner'));

router.patch('/availability', async (req, res) => {
  try {
    const { availability_status } = req.body;
    if (!['online', 'offline'].includes(availability_status)) {
      return errorResponse(res, 'availability_status must be online or offline', 400);
    }
    await pool.execute(
      `INSERT INTO delivery_partner_profiles (user_id, availability_status) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE availability_status = VALUES(availability_status)`,
      [req.user.user_id, availability_status]
    );
    return successResponse(res, { availability_status }, 'Availability updated');
  } catch (err) {
    logger.error('DP availability error:', err);
    return errorResponse(res, err.message, 500);
  }
});

router.get('/earnings', async (req, res) => {
  try {
    const [[row]] = await pool.execute(
      `SELECT
         COALESCE(SUM(CASE WHEN DATE(delivered_at) = CURDATE() THEN earning_amount ELSE 0 END), 0) AS today_earnings,
         COALESCE(SUM(CASE WHEN MONTH(delivered_at) = MONTH(CURDATE()) AND YEAR(delivered_at) = YEAR(CURDATE()) THEN earning_amount ELSE 0 END), 0) AS month_earnings,
         COALESCE(SUM(earning_amount), 0) AS total_earnings,
         COUNT(*) AS total_deliveries
       FROM delivery_assignments
       WHERE delivery_partner_id = ? AND assignment_status = 'delivered'`,
      [req.user.user_id]
    );
    return successResponse(res, {
      today_earnings: Number(row.today_earnings || 0),
      month_earnings: Number(row.month_earnings || 0),
      total_earnings: Number(row.total_earnings || 0),
      total_deliveries: Number(row.total_deliveries || 0),
    }, 'Earnings retrieved');
  } catch (err) {
    logger.error('DP earnings error:', err);
    return errorResponse(res, err.message, 500);
  }
});

router.get('/history', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit || '20', 10), 100);
    const [assignments] = await pool.execute(
      `SELECT da.*, s.store_name, a.city AS customer_area
       FROM delivery_assignments da
       JOIN orders o ON o.order_id = da.order_id
       JOIN stores s ON s.store_id = o.store_id
       LEFT JOIN addresses a ON a.address_id = o.delivery_address_id
       WHERE da.delivery_partner_id = ? AND da.assignment_status = 'delivered'
       ORDER BY da.delivered_at DESC LIMIT ${limit}`,
      [req.user.user_id]
    );
    return successResponse(res, { assignments }, 'Delivery history retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.get('/assignments', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit || '30', 10), 100);
    const statusList = req.query.status ? req.query.status.split(',').map((s) => s.trim()) : null;

    const params = [req.user.user_id];
    let statusCondition = '';
    if (statusList && statusList.length > 0) {
      const placeholders = statusList.map(() => '?').join(',');
      statusCondition = ` AND da.assignment_status IN (${placeholders})`;
      params.push(...statusList);
    }

    const [assignments] = await pool.execute(
      `SELECT da.*, s.store_name, s.address_line AS store_address, a.city AS customer_area
       FROM delivery_assignments da
       JOIN orders o ON o.order_id = da.order_id
       JOIN stores s ON s.store_id = o.store_id
       LEFT JOIN addresses a ON a.address_id = o.delivery_address_id
       WHERE (da.delivery_partner_id = ? OR (da.delivery_partner_id IS NULL AND da.assignment_status = 'pending'))
       ${statusCondition}
       ORDER BY da.assigned_at DESC LIMIT ${limit}`,
      params
    );

    return successResponse(res, { assignments }, 'Assignments retrieved');
  } catch (err) {
    logger.error('DP assignments error:', err);
    return errorResponse(res, err.message, 500);
  }
});

router.get('/assignments/:id', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT da.*, s.store_name, s.address_line AS store_address, s.phone AS store_phone,
              s.latitude AS store_latitude, s.longitude AS store_longitude
       FROM delivery_assignments da
       JOIN orders o ON o.order_id = da.order_id
       JOIN stores s ON s.store_id = o.store_id
       WHERE da.assignment_id = ? LIMIT 1`,
      [req.params.id]
    );
    const assignment = rows[0];
    if (!assignment) return errorResponse(res, 'Assignment not found', 404);
    if (assignment.delivery_partner_id && assignment.delivery_partner_id !== req.user.user_id) {
      return errorResponse(res, 'Unauthorized', 403);
    }

    const order = await OrderModel.getOrderWithDetails(assignment.order_id);
    return successResponse(res, { assignment, order, items: order?.items || [] }, 'Assignment details retrieved');
  } catch (err) {
    logger.error('DP assignment detail error:', err);
    return errorResponse(res, err.message, 500);
  }
});

router.patch('/assignments/:id/accept', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[assignment]] = await conn.query('SELECT * FROM delivery_assignments WHERE assignment_id = ? FOR UPDATE', [req.params.id]);
    if (!assignment) throw Object.assign(new Error('Assignment not found'), { statusCode: 404 });
    if (assignment.assignment_status !== 'pending') {
      throw Object.assign(new Error('Assignment is no longer pending'), { statusCode: 409 });
    }
    await conn.execute(
      "UPDATE delivery_assignments SET delivery_partner_id = ?, assignment_status = 'accepted', accepted_at = NOW() WHERE assignment_id = ?",
      [req.user.user_id, req.params.id]
    );
    await conn.execute("UPDATE orders SET order_status = 'assigned', updated_at = NOW() WHERE order_id = ?", [assignment.order_id]);
    await conn.commit();
    return successResponse(res, null, 'Assignment accepted');
  } catch (err) {
    await conn.rollback();
    return errorResponse(res, err.message, err.statusCode || 500);
  } finally {
    conn.release();
  }
});

router.patch('/assignments/:id/reject', async (req, res) => {
  try {
    const [[assignment]] = await pool.query('SELECT * FROM delivery_assignments WHERE assignment_id = ?', [req.params.id]);
    if (!assignment) return errorResponse(res, 'Assignment not found', 404);
    await pool.execute(
      "UPDATE delivery_assignments SET delivery_partner_id = NULL, assignment_status = 'pending' WHERE assignment_id = ?",
      [req.params.id]
    );
    return successResponse(res, null, 'Assignment declined');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.patch('/assignments/:id/pickup', async (req, res) => {
  try {
    const [[assignment]] = await pool.query('SELECT * FROM delivery_assignments WHERE assignment_id = ?', [req.params.id]);
    if (!assignment || assignment.delivery_partner_id !== req.user.user_id) {
      return errorResponse(res, 'Assignment not found', 404);
    }
    await pool.execute(
      "UPDATE delivery_assignments SET assignment_status = 'picked_up', picked_up_at = NOW() WHERE assignment_id = ?",
      [req.params.id]
    );
    await OrderService.updateOrderStatus(assignment.order_id, 'out_for_delivery', req.user.user_id);
    return successResponse(res, null, 'Order picked up');
  } catch (err) {
    return errorResponse(res, err.message, err.statusCode || 500);
  }
});

router.patch('/assignments/:id/deliver', async (req, res) => {
  try {
    const [[assignment]] = await pool.query('SELECT * FROM delivery_assignments WHERE assignment_id = ?', [req.params.id]);
    if (!assignment || assignment.delivery_partner_id !== req.user.user_id) {
      return errorResponse(res, 'Assignment not found', 404);
    }
    const { otp_code, lat, lng } = req.body || {};
    if (otp_code || (lat !== undefined && lng !== undefined)) {
      await pool.execute(
        `INSERT INTO delivery_proof (order_id, assignment_id, delivery_partner_id, otp_code, latitude, longitude)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [assignment.order_id, assignment.assignment_id, req.user.user_id, otp_code || null, lat ?? null, lng ?? null]
      );
    }
    await pool.execute(
      "UPDATE delivery_assignments SET assignment_status = 'delivered', delivered_at = NOW() WHERE assignment_id = ?",
      [req.params.id]
    );
    await OrderService.updateOrderStatus(assignment.order_id, 'delivered', req.user.user_id);
    const [[existingEarn]] = await pool.query(
      "SELECT transaction_id FROM financial_transactions WHERE reference_id = ? AND beneficiary_type = 'delivery_partner' LIMIT 1",
      [`DEL-${assignment.assignment_id}`]
    );
    if (!existingEarn) {
      await pool.execute(
        `INSERT INTO financial_transactions (order_id, beneficiary_type, beneficiary_id, transaction_type, amount, status, reference_id)
         VALUES (?, 'delivery_partner', ?, 'delivery_earning', ?, 'completed', ?)`,
        [assignment.order_id, req.user.user_id, assignment.earning_amount, `DEL-${assignment.assignment_id}`]
      );
    }
    return successResponse(res, null, 'Order delivered');
  } catch (err) {
    return errorResponse(res, err.message, err.statusCode || 500);
  }
});

router.post('/location', async (req, res) => {
  try {
    const { assignment_id, lat, lng } = req.body;
    const latNum = Number(lat);
    const lngNum = Number(lng);
    if (
      !assignment_id ||
      !Number.isFinite(latNum) ||
      !Number.isFinite(lngNum) ||
      latNum < -90 ||
      latNum > 90 ||
      lngNum < -180 ||
      lngNum > 180
    ) {
      return errorResponse(res, 'Valid assignment_id, lat (-90..90), and lng (-180..180) are required', 400);
    }
    const [[assignment]] = await pool.query('SELECT assignment_id, order_id, delivery_partner_id FROM delivery_assignments WHERE assignment_id = ? LIMIT 1', [assignment_id]);
    if (!assignment || assignment.delivery_partner_id !== req.user.user_id) {
      return errorResponse(res, 'Unauthorized or assignment not found', 403);
    }
    await pool.execute(
      'INSERT INTO location_updates (assignment_id, delivery_partner_id, latitude, longitude) VALUES (?, ?, ?, ?)',
      [assignment_id, req.user.user_id, latNum, lngNum]
    );
    const io = req.app.get('io');
    if (io) {
      const payload = { assignment_id: Number(assignment_id), order_id: assignment.order_id, lat: latNum, lng: lngNum, timestamp: new Date().toISOString() };
      io.to(`order:${assignment.order_id}`).emit(`delivery:location:${assignment_id}`, payload);
      io.to(`order:${assignment.order_id}`).emit('delivery:locationUpdated', payload);
    }
    return successResponse(res, null, 'Location updated');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.post('/assignments/:id/proof', async (req, res) => {
  try {
    const { otp_code, lat, lng } = req.body;
    const [[assignment]] = await pool.query('SELECT * FROM delivery_assignments WHERE assignment_id = ?', [req.params.id]);
    if (!assignment || assignment.delivery_partner_id !== req.user.user_id) {
      return errorResponse(res, 'Assignment not found', 404);
    }
    await pool.execute(
      `INSERT INTO delivery_proof (order_id, assignment_id, delivery_partner_id, otp_code, latitude, longitude)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [assignment.order_id, assignment.assignment_id, req.user.user_id, otp_code || null, lat || null, lng || null]
    );
    return successResponse(res, null, 'Delivery proof recorded', 201);
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

module.exports = router;
