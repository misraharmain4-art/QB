const OrderModel = require('../models/OrderModel');
const CartModel = require('../models/CartModel');
const InventoryModel = require('../models/InventoryModel');
const StoreModel = require('../models/StoreModel');
const { pool } = require('../config/database');
const logger = require('../utils/logger');

class OrderService {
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

      for (const item of cart.items) {
        const inv = await InventoryModel.findById(item.inventory_id);
        if (!inv) {
          throw Object.assign(new Error(`Product ${item.name} is no longer available`), { statusCode: 404 });
        }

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

      const grandTotal = subtotal + deliveryFee + platformFee;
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
        discount: 0,
        grand_total: grandTotal,
        pickup_code: pickupCode,
        notes: payload.notes || null,
        payment_method: paymentMethod,
      });

      await OrderModel.insertItems(
        connection,
        orderItems.map((i) => ({ ...i, order_id: orderId }))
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

      return await OrderModel.getOrderWithDetails(orderId);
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
      return await OrderModel.getOrderWithDetails(orderId);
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
