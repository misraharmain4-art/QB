const OrderModel = require('../models/OrderModel');
const CartModel = require('../models/CartModel');
const InventoryModel = require('../models/InventoryModel');
const StoreModel = require('../models/StoreModel');
const ExpiryService = require('./ExpiryService');
const EmailService = require('./EmailService');
const RewardService = require('./RewardService');
const { pool } = require('../config/database');
const logger = require('../utils/logger');

let ioInstance = null;

class OrderService {
  static setIO(io) {
    ioInstance = io;
  }

  static _emitOrderEvent(orderId, event, payload) {
    if (ioInstance) {
      ioInstance.to(`order:${orderId}`).emit(event, payload);
    }
  }

  static async validateCoupon(conn, couponCode, subtotal) {
    if (!couponCode || !String(couponCode).trim()) {
      return { coupon: null, discount: 0 };
    }
    const code = String(couponCode).trim().toUpperCase();
    const [rows] = await conn.query('SELECT * FROM coupons WHERE code = ? AND is_active = 1 LIMIT 1', [code]);
    const coupon = rows[0];
    if (!coupon) {
      throw Object.assign(new Error('Invalid or inactive coupon code'), { statusCode: 400 });
    }
    const today = new Date().toISOString().slice(0, 10);
    if (coupon.start_date && new Date(coupon.start_date).toISOString().slice(0, 10) > today) {
      throw Object.assign(new Error('Coupon is not active yet'), { statusCode: 400 });
    }
    if (coupon.expiry_date && new Date(coupon.expiry_date).toISOString().slice(0, 10) < today) {
      throw Object.assign(new Error('Coupon has expired'), { statusCode: 400 });
    }
    if (coupon.usage_limit !== null && coupon.used_count >= coupon.usage_limit) {
      throw Object.assign(new Error('Coupon usage limit reached'), { statusCode: 400 });
    }
    if (subtotal < parseFloat(coupon.min_order_amount || 0)) {
      throw Object.assign(new Error(`Minimum order amount ₹${coupon.min_order_amount} required for ${code}`), { statusCode: 400 });
    }

    let discount =
      coupon.discount_type === 'percentage'
        ? (subtotal * parseFloat(coupon.discount_value)) / 100
        : parseFloat(coupon.discount_value);

    if (coupon.max_discount !== null) {
      discount = Math.min(discount, parseFloat(coupon.max_discount));
    }
    discount = parseFloat(Math.min(subtotal, Math.max(0, discount)).toFixed(2));
    return { coupon, discount };
  }
  static async _getConfigMap(conn) {
    const [rows] = await conn.query('SELECT config_key, config_value FROM platform_config');
    return Object.fromEntries(rows.map((r) => [r.config_key, parseFloat(r.config_value)]));
  }

  /**
   * Create order from cart with inventory decrement and address persistence
   */
  static async createOrderFromCart(userId, payload = {}) {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      const cart = await CartModel.getCartWithDetails(userId);
      if (!cart || !cart.items || cart.items.length === 0) {
        throw Object.assign(new Error('Cart is empty'), { statusCode: 400 });
      }

      const store = await StoreModel.findById(cart.store_id);
      if (!store) {
        throw Object.assign(new Error('Store not found'), { statusCode: 404 });
      }

      const fulfillmentType = payload.fulfillment_type === 'self_pickup' ? 'self_pickup' : 'home_delivery';
      const deliveryMgmtType =
        fulfillmentType === 'self_pickup'
          ? 'self_pickup'
          : payload.delivery_management_type === 'shopkeeper'
            ? 'shopkeeper'
            : 'quickbasket';
      const paymentMethod = payload.payment_method === 'cod' ? 'cod' : 'razorpay';

      let deliveryAddressId = payload.delivery_address_id || null;
      if (fulfillmentType === 'home_delivery' && !deliveryAddressId) {
        const addr = payload.delivery_address;
        if (!addr || !addr.address_line1 || !addr.city || !addr.pincode) {
          throw Object.assign(new Error('Delivery address is required for home delivery'), { statusCode: 400 });
        }
        const [addrRes] = await connection.execute(
          `INSERT INTO addresses (user_id, address_type, label, address_line1, address_line2, city, state, pincode, latitude, longitude, is_default)
           VALUES (?, 'home', 'Home', ?, ?, ?, ?, ?, ?, ?, 0)`,
          [
            userId,
            addr.address_line1,
            addr.address_line2 || null,
            addr.city,
            addr.state || 'Telangana',
            addr.pincode,
            addr.latitude ?? null,
            addr.longitude ?? null,
          ]
        );
        deliveryAddressId = addrRes.insertId;
      }

      const cfg = await this._getConfigMap(connection);
      const deliveryFee = fulfillmentType === 'home_delivery' ? (cfg.delivery_fee_base ?? 30) : 0;
      const platformFee = cfg.platform_fee_flat ?? 10;
      const commissionRate = cfg.platform_commission_rate ?? 5;

      let subtotal = 0;
      const orderItems = [];
      const allBatchAllocations = [];

      for (const item of cart.items) {
        const inv = await InventoryModel.findById(item.inventory_id);
        if (!inv) {
          throw Object.assign(new Error(`Product ${item.name} is no longer available`), { statusCode: 404 });
        }

        const allocations = await ExpiryService.allocateFEFO(connection, store.store_id, inv.product_id, item.quantity, null);
        allBatchAllocations.push(...allocations);
        await InventoryModel.decrementStock(connection, item.inventory_id, item.quantity);

        const unitPrice = parseFloat(inv.price);
        subtotal += unitPrice * item.quantity;

        orderItems.push({
          inventory_id: item.inventory_id,
          product_id: inv.product_id,
          product_name: inv.name,
          unit_price: unitPrice,
          quantity: item.quantity,
        });
      }

      const { coupon, discount } = await this.validateCoupon(connection, payload.coupon_code, subtotal);
      if (coupon) {
        await connection.execute('UPDATE coupons SET used_count = used_count + 1 WHERE coupon_id = ?', [coupon.coupon_id]);
      }

      const grandTotal = parseFloat(Math.max(0, subtotal + deliveryFee + platformFee - discount).toFixed(2));
      const pickupCode =
        fulfillmentType === 'self_pickup' ? String(Math.floor(100000 + Math.random() * 900000)) : null;

      const orderId = await OrderModel.create(connection, {
        customer_id: userId,
        store_id: store.store_id,
        city_id: store.city_id || 1,
        delivery_address_id: deliveryAddressId,
        fulfillment_type: fulfillmentType,
        delivery_management_type: deliveryMgmtType,
        subtotal,
        delivery_fee: deliveryFee,
        platform_fee: platformFee,
        discount,
        grand_total: grandTotal,
        pickup_code: pickupCode,
        notes: payload.notes || null,
        payment_method: paymentMethod,
      });

      await OrderModel.insertItems(
        connection,
        orderItems.map((i) => ({ ...i, order_id: orderId }))
      );

      for (const alloc of allBatchAllocations) {
        await connection.execute(
          `INSERT INTO order_batch_allocations (order_id, batch_id, product_id, quantity)
           VALUES (?, ?, ?, ?)`,
          [orderId, alloc.batch_id, alloc.product_id, alloc.quantity]
        );
      }

      await connection.execute(
        `INSERT INTO order_status_history (order_id, status, changed_by, notes)
         VALUES (?, 'placed', ?, ?)`,
        [orderId, userId, coupon ? `Coupon applied: ${coupon.code}` : 'Order placed']
      );

      // Record payment intent
      await connection.execute(
        `INSERT INTO payments (order_id, payment_method, amount, payment_status)
         VALUES (?, ?, ?, ?)`,
        [orderId, paymentMethod, grandTotal, paymentMethod === 'cod' ? 'pending' : 'created']
      );

      // Record platform commission
      const commissionAmount = parseFloat(((subtotal * commissionRate) / 100).toFixed(2));
      await connection.execute(
        `INSERT INTO commissions (order_id, store_id, commission_rate, commission_amount)
         VALUES (?, ?, ?, ?)`,
        [orderId, store.store_id, commissionRate, commissionAmount]
      );

      // Clear cart
      await connection.execute('DELETE FROM cart_items WHERE cart_id = ?', [cart.cart_id]);
      await connection.execute('DELETE FROM carts WHERE cart_id = ?', [cart.cart_id]);

      await connection.commit();
      logger.info(`Order created: ${orderId} for user ${userId}`);

      const createdOrder = await OrderModel.getOrderWithDetails(orderId);
      if (createdOrder?.customer_email) {
        EmailService.sendOrderConfirmation(createdOrder.customer_email, orderId, grandTotal).catch(() => {});
      }
      return createdOrder;
    } catch (error) {
      await connection.rollback();
      logger.error('Order creation failed:', error);
      throw error;
    } finally {
      connection.release();
    }
  }

  /**
   * Update order status with state machine validation & stock/assignment side effects
   */
  static async updateOrderStatus(orderId, newStatus, updatedBy, reason = null) {
    const order = await OrderModel.findById(orderId);
    if (!order) {
      throw Object.assign(new Error('Order not found'), { statusCode: 404 });
    }

    const validTransitions = {
      placed: ['confirmed', 'cancelled'],
      confirmed: ['preparing', 'ready', 'cancelled'],
      preparing: ['ready', 'cancelled'],
      ready: ['assigned', 'picked_up', 'out_for_delivery', 'delivered', 'cancelled'],
      assigned: ['picked_up', 'out_for_delivery', 'cancelled'],
      picked_up: ['out_for_delivery', 'delivered'],
      out_for_delivery: ['delivered'],
      delivered: [],
      cancelled: [],
    };

    if (!validTransitions[order.order_status]?.includes(newStatus)) {
      throw Object.assign(
        new Error(`Invalid status transition from ${order.order_status} to ${newStatus}`),
        { statusCode: 400 }
      );
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      if (newStatus === 'cancelled') {
        const [items] = await conn.query(
          'SELECT inventory_id, quantity FROM order_items WHERE order_id = ?',
          [orderId]
        );
        for (const item of items) {
          await InventoryModel.incrementStock(conn, item.inventory_id, item.quantity);
        }
        await ExpiryService.releaseOrderAllocations(conn, orderId);
        await conn.execute(
          'UPDATE orders SET order_status = ?, cancellation_reason = ?, updated_at = NOW() WHERE order_id = ?',
          ['cancelled', reason, orderId]
        );
      } else {
        await conn.execute(
          'UPDATE orders SET order_status = ?, updated_at = NOW() WHERE order_id = ?',
          [newStatus, orderId]
        );
      }

      await conn.execute(
        `INSERT INTO order_status_history (order_id, status, changed_by, notes)
         VALUES (?, ?, ?, ?)`,
        [orderId, newStatus, updatedBy || null, reason || null]
      );

      // Auto-create delivery assignment when ready for QuickBasket home delivery
      if (
        newStatus === 'ready' &&
        order.fulfillment_type === 'home_delivery' &&
        order.delivery_management_type === 'quickbasket'
      ) {
        const [existing] = await conn.query(
          'SELECT assignment_id FROM delivery_assignments WHERE order_id = ? LIMIT 1',
          [orderId]
        );
        if (existing.length === 0) {
          const cfg = await this._getConfigMap(conn);
          const earning = cfg.delivery_partner_earn_base ?? 20;
          await conn.execute(
            `INSERT INTO delivery_assignments (order_id, management_type, delivery_partner_id, assignment_status, earning_amount)
             VALUES (?, 'quickbasket', NULL, 'pending', ?)`,
            [orderId, earning]
          );
        }
      }

      // When delivered, mark COD paid & record shopkeeper credit
      if (newStatus === 'delivered') {
        if (order.payment_status === 'pending_cod') {
          await conn.execute("UPDATE orders SET payment_status = 'paid' WHERE order_id = ?", [orderId]);
          await conn.execute(
            "UPDATE payments SET payment_status = 'paid', verified_at = NOW() WHERE order_id = ? AND payment_method = 'cod'",
            [orderId]
          );
        }
        await this._recordOrderFinancials(conn, order);
      }

      await conn.commit();
      const updated = await OrderModel.getOrderWithDetails(orderId);
      this._emitOrderEvent(orderId, 'order_status', { order_id: Number(orderId), status: newStatus });
      this._emitOrderEvent(orderId, 'delivery:statusUpdated', { order_id: Number(orderId), status: newStatus });
      if (updated?.customer_email) {
        EmailService.sendOrderStatusUpdate(updated.customer_email, orderId, newStatus).catch(() => {});
      }
      if (newStatus === 'delivered' && updated) {
        const custPoints = Math.max(5, Math.floor(Number(updated.grand_total || 0) / 10));
        RewardService.creditReward({
          userId: updated.customer_id,
          role: 'customer',
          txType: 'earn_order',
          pointsDelta: custPoints,
          referenceId: `ORD-CUST-${orderId}`,
          description: `Earned ${custPoints} loyalty points on Order #${orderId}`,
        }).catch(() => {});
        if (updated.owner_user_id) {
          RewardService.creditReward({
            userId: updated.owner_user_id,
            role: 'shopkeeper',
            txType: 'earn_milestone',
            pointsDelta: 10,
            referenceId: `ORD-SK-${orderId}`,
            description: `Store fulfillment points for Order #${orderId}`,
          }).catch(() => {});
        }
        if (updated.delivery_partner_id) {
          RewardService.creditReward({
            userId: updated.delivery_partner_id,
            role: 'delivery_partner',
            txType: 'earn_milestone',
            pointsDelta: 15,
            referenceId: `ORD-DP-${orderId}`,
            description: `On-time delivery points for Order #${orderId}`,
          }).catch(() => {});
        }
      }
      return updated;
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }

  static async _recordOrderFinancials(conn, order) {
    const [existingTx] = await conn.query(
      "SELECT transaction_id FROM financial_transactions WHERE order_id = ? AND beneficiary_type = 'shopkeeper' LIMIT 1",
      [order.order_id]
    );
    if (existingTx.length > 0) return;

    const [commRows] = await conn.query('SELECT commission_amount FROM commissions WHERE order_id = ?', [order.order_id]);
    const commission = commRows[0] ? parseFloat(commRows[0].commission_amount) : 0;
    const shopkeeperNet = Math.max(0, parseFloat(order.subtotal) - commission);

    await conn.execute(
      `INSERT INTO financial_transactions (order_id, beneficiary_type, beneficiary_id, transaction_type, amount, status, reference_id)
       VALUES (?, 'shopkeeper', ?, 'credit', ?, 'completed', ?)`,
      [order.order_id, order.owner_user_id, shopkeeperNet, `ORD-${order.order_id}`]
    );
    if (commission > 0) {
      await conn.execute(
        `INSERT INTO financial_transactions (order_id, beneficiary_type, beneficiary_id, transaction_type, amount, status, reference_id)
         VALUES (?, 'platform', 1, 'commission', ?, 'completed', ?)`,
        [order.order_id, commission, `COMM-${order.order_id}`]
      );
    }
  }
}

module.exports = OrderService;
