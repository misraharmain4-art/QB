const crypto = require('crypto');
const OrderModel = require('../models/OrderModel');
const EmailService = require('./EmailService');
const { pool } = require('../config/database');
const logger = require('../utils/logger');

class PaymentService {
  static _isPlaceholderKey() {
    const keyId = process.env.RAZORPAY_KEY_ID || '';
    const secret = process.env.RAZORPAY_KEY_SECRET || '';
    return !keyId || keyId.includes('XXXX') || !secret || secret.includes('YOUR_');
  }

  /**
   * Create a Razorpay order (or simulated demo order in dev when keys are placeholders)
   */
  static async createOrder(orderId) {
    const order = await OrderModel.findById(orderId);
    if (!order) {
      throw Object.assign(new Error('Order not found'), { statusCode: 404 });
    }

    const amountPaise = Math.round(parseFloat(order.grand_total) * 100);
    const demoMode = this._isPlaceholderKey();
    let razorpayOrderId = `order_demo_${orderId}_${Date.now()}`;

    if (!demoMode) {
      const Razorpay = require('razorpay');
      const rzp = new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET,
      });
      const rzpOrder = await rzp.orders.create({
        amount: amountPaise,
        currency: 'INR',
        receipt: `qb_order_${orderId}`,
      });
      razorpayOrderId = rzpOrder.id;
    }

    await pool.execute(
      `UPDATE payments SET payment_method = 'razorpay', gateway_reference = ?, payment_status = 'pending', updated_at = NOW()
       WHERE order_id = ?`,
      [razorpayOrderId, orderId]
    );

    return {
      order_id: orderId,
      razorpay_order_id: razorpayOrderId,
      amount: amountPaise,
      currency: 'INR',
      demo_mode: demoMode,
    };
  }

  /**
   * Verify Razorpay payment (supports demo_mode in dev when keys are placeholders)
   */
  static async verifyPayment({ order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature, demo_mode }) {
    const isDemo = demo_mode || this._isPlaceholderKey();
    if (!isDemo) {
      const expected = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');
      if (expected !== razorpay_signature) {
        throw Object.assign(new Error('Invalid payment signature'), { statusCode: 400 });
      }
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      let targetOrderId = order_id;
      if (!targetOrderId && razorpay_order_id) {
        const [rows] = await conn.query('SELECT order_id FROM payments WHERE gateway_reference = ? LIMIT 1', [razorpay_order_id]);
        targetOrderId = rows[0]?.order_id;
      }
      if (!targetOrderId) {
        throw Object.assign(new Error('Order not found for payment'), { statusCode: 404 });
      }

      const payRef = razorpay_payment_id || `pay_demo_${Date.now()}`;
      const [[existingOrder]] = await conn.query(
        'SELECT customer_id, payment_status, grand_total FROM orders WHERE order_id = ? FOR UPDATE',
        [targetOrderId]
      );
      if (!existingOrder) {
        throw Object.assign(new Error('Order not found for payment'), { statusCode: 404 });
      }
      if (existingOrder.payment_status === 'paid') {
        await conn.commit();
        return { success: true, order_id: targetOrderId, payment_id: payRef, idempotent: true };
      }

      await conn.execute(
        `UPDATE payments SET payment_status = 'paid', gateway_reference = ?, idempotency_key = ?, verified_at = NOW()
         WHERE order_id = ?`,
        [payRef, payRef, targetOrderId]
      );
      await conn.execute(
        `UPDATE orders SET payment_status = 'paid', order_status = IF(order_status = 'placed', 'confirmed', order_status), updated_at = NOW()
         WHERE order_id = ?`,
        [targetOrderId]
      );

      await conn.commit();
      logger.info(`Payment verified for order ${targetOrderId}: ${payRef}`);
      const [[cust]] = await pool.query('SELECT email FROM users WHERE user_id = ? LIMIT 1', [existingOrder.customer_id]);
      if (cust?.email) {
        EmailService.sendPaymentNotification(cust.email, targetOrderId, 'paid', existingOrder.grand_total).catch(() => {});
      }
      return { success: true, order_id: targetOrderId, payment_id: payRef };
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }

  static async initiatePayment(orderId, paymentMethod) {
    if (paymentMethod === 'cod') {
      await pool.execute("UPDATE orders SET payment_status = 'pending_cod' WHERE order_id = ?", [orderId]);
      return { success: true, paymentMethod: 'cod', message: 'Cash on Delivery selected' };
    }
    return this.createOrder(orderId);
  }

  static async processPaymentWebhook(payload, signature) {
    const rawBody = Buffer.isBuffer(payload) ? payload.toString('utf8') : JSON.stringify(payload || {});
    let parsed = payload;
    if (Buffer.isBuffer(payload)) {
      try {
        parsed = JSON.parse(rawBody);
      } catch {
        throw Object.assign(new Error('Invalid webhook JSON payload'), { statusCode: 400 });
      }
    }

    const secret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
    if (secret && !secret.includes('YOUR_')) {
      const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
      if (!signature || expected !== signature) {
        throw Object.assign(new Error('Invalid webhook signature'), { statusCode: 400 });
      }
    }
    const entity = parsed?.payload?.payment?.entity || parsed;
    return this.verifyPayment({
      razorpay_order_id: entity.order_id || entity.razorpay_order_id,
      razorpay_payment_id: entity.id || entity.razorpay_payment_id,
      demo_mode: this._isPlaceholderKey(),
    });
  }

  static async processRefund(orderId, reason, amountOverride = null) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [[order]] = await conn.query('SELECT customer_id, grand_total, payment_status FROM orders WHERE order_id = ? FOR UPDATE', [orderId]);
      if (!order) throw Object.assign(new Error('Order not found'), { statusCode: 404 });
      if (order.payment_status === 'refunded' && amountOverride === null) {
        await conn.commit();
        return { success: true, refundAmount: order.grand_total, reason, idempotent: true };
      }
      if (order.payment_status !== 'paid' && order.payment_status !== 'refunded') {
        throw Object.assign(new Error('Cannot refund - payment not completed'), { statusCode: 400 });
      }
      const refundAmt = amountOverride !== null ? Math.min(Number(order.grand_total), Math.max(0.01, Number(amountOverride))) : Number(order.grand_total);
      await conn.execute("UPDATE orders SET payment_status = 'refunded', order_status = 'refunded', updated_at = NOW() WHERE order_id = ?", [orderId]);
      await conn.execute("UPDATE payments SET payment_status = 'refunded', updated_at = NOW() WHERE order_id = ?", [orderId]);
      await conn.commit();
      const [[cust]] = await pool.query('SELECT email FROM users WHERE user_id = ? LIMIT 1', [order.customer_id]);
      if (cust?.email) {
        EmailService.sendRefundNotification(cust.email, orderId, refundAmt).catch(() => {});
      }
      return { success: true, refundAmount: refundAmt, reason };
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }
}

function connectionRelease(conn) {
  if (conn) conn.release();
}

module.exports = PaymentService;
