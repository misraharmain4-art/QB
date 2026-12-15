const BaseModel = require('./BaseModel');

class OrderModel extends BaseModel {

  static async findById(orderId) {
    const rows = await this.query(
      `SELECT o.*,
              u.name  AS customer_name,
              u.email AS customer_email,
              cp.phone AS customer_phone,
              s.store_name, s.address_line AS store_address, s.owner_user_id,
              s.latitude AS store_lat, s.longitude AS store_lng, s.phone AS store_phone,
              CONCAT_WS(', ', a.address_line1, a.city, a.pincode) AS delivery_address,
              a.latitude AS delivery_lat, a.longitude AS delivery_lng,
              (SELECT p.payment_method FROM payments p WHERE p.order_id = o.order_id ORDER BY p.payment_id DESC LIMIT 1) AS payment_method,
              da.assignment_id, da.assignment_status, da.delivery_partner_id,
              dp_u.name AS delivery_partner_name,
              lu.latitude AS dp_lat, lu.longitude AS dp_lng, lu.recorded_at AS dp_location_at
       FROM orders o
       JOIN users   u ON u.user_id  = o.customer_id
       LEFT JOIN customer_profiles cp ON cp.user_id = u.user_id
       JOIN stores  s ON s.store_id = o.store_id
       LEFT JOIN addresses a ON a.address_id = o.delivery_address_id
       LEFT JOIN delivery_assignments da ON da.assignment_id = (
         SELECT assignment_id FROM delivery_assignments WHERE order_id = o.order_id ORDER BY assignment_id DESC LIMIT 1
       )
       LEFT JOIN users dp_u ON dp_u.user_id = da.delivery_partner_id
       LEFT JOIN location_updates lu ON lu.update_id = (
         SELECT update_id FROM location_updates WHERE assignment_id = da.assignment_id ORDER BY update_id DESC LIMIT 1
       )
       WHERE o.order_id = ?`,
      [orderId]
    );
    return rows[0] || null;
  }

  static async getOrderWithDetails(orderId) {
    const order = await this.findById(orderId);
    if (!order) return null;
    const items = await this.findItems(orderId);
    let status_history = [];
    let delivery_proof = null;
    try {
      status_history = await this.query(
        'SELECT history_id, status, changed_by, notes, created_at FROM order_status_history WHERE order_id = ? ORDER BY created_at ASC',
        [orderId]
      );
      const proofs = await this.query(
        'SELECT proof_id, otp_code, latitude, longitude, verified_at FROM delivery_proof WHERE order_id = ? ORDER BY verified_at DESC LIMIT 1',
        [orderId]
      );
      delivery_proof = proofs[0] || null;
    } catch {
      /* optional tables if not yet synced */
    }
    return { ...order, items, status_history, delivery_proof };
  }

  static async findItems(orderId) {
    return this.query(
      `SELECT oi.*, p.image_url FROM order_items oi
       LEFT JOIN products p ON p.product_id = oi.product_id
       WHERE oi.order_id = ? ORDER BY oi.order_item_id`,
      [orderId]
    );
  }

  static async listForCustomer(customerId, { status, page = 1, limit = 20 } = {}) {
    const conditions = ['o.customer_id = ?'];
    const params     = [customerId];
    if (status === 'active') {
      conditions.push("o.order_status IN ('placed','confirmed','preparing','ready','assigned','picked_up','out_for_delivery')");
    } else if (status) {
      conditions.push('o.order_status = ?');
      params.push(status);
    }
    const sql = `SELECT o.order_id, o.order_status, o.payment_status, o.grand_total,
                        o.fulfillment_type, o.created_at, s.store_name,
                        (SELECT COUNT(*) FROM order_items WHERE order_id = o.order_id) AS item_count
                 FROM orders o JOIN stores s ON s.store_id = o.store_id
                 WHERE ${conditions.join(' AND ')} ORDER BY o.created_at DESC`;
    return this.paginate(sql, params, { page, limit });
  }

  static async listForStore(storeId, { status, date, page = 1, limit = 30 } = {}) {
    const conditions = ['o.store_id = ?'];
    const params     = [storeId];
    if (status) { conditions.push('o.order_status = ?'); params.push(status); }
    if (date)   { conditions.push('DATE(o.created_at) = ?'); params.push(date); }
    const sql = `SELECT o.order_id, o.order_status, o.payment_status, o.grand_total,
                        o.fulfillment_type, o.delivery_management_type, o.created_at,
                        u.name AS customer_name, u.email AS customer_email,
                        (SELECT COUNT(*) FROM order_items WHERE order_id = o.order_id) AS item_count
                 FROM orders o JOIN users u ON u.user_id = o.customer_id
                 WHERE ${conditions.join(' AND ')} ORDER BY o.created_at DESC`;
    return this.paginate(sql, params, { page, limit });
  }

  static async listAll({ status, storeId, cityId, dateFrom, dateTo, q, page = 1, limit = 50 } = {}) {
    const conditions = ['1=1'];
    const params     = [];
    if (status)   { conditions.push('o.order_status = ?');      params.push(status);   }
    if (storeId)  { conditions.push('o.store_id = ?');           params.push(storeId);  }
    if (cityId)   { conditions.push('o.city_id = ?');            params.push(cityId);   }
    if (dateFrom) { conditions.push('DATE(o.created_at) >= ?'); params.push(dateFrom); }
    if (dateTo)   { conditions.push('DATE(o.created_at) <= ?'); params.push(dateTo);   }
    if (q)        { conditions.push('(u.name LIKE ? OR u.email LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
    const sql = `SELECT o.order_id, o.order_status, o.payment_status, o.grand_total,
                        o.fulfillment_type, o.created_at,
                        u.name AS customer_name, s.store_name
                 FROM orders o
                 JOIN users  u ON u.user_id  = o.customer_id
                 JOIN stores s ON s.store_id = o.store_id
                 WHERE ${conditions.join(' AND ')} ORDER BY o.created_at DESC`;
    return this.paginate(sql, params, { page, limit });
  }

  static async create(conn, data) {
    const [result] = await conn.execute(
      `INSERT INTO orders
         (customer_id, store_id, city_id, delivery_address_id,
          fulfillment_type, delivery_management_type,
          subtotal, delivery_fee, platform_fee, discount, grand_total,
          pickup_code, notes, order_status, payment_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'placed',
         IF(? = 'cod', 'pending_cod', 'pending'))`,
      [data.customer_id, data.store_id, data.city_id,
       data.delivery_address_id || null,
       data.fulfillment_type, data.delivery_management_type,
       data.subtotal, data.delivery_fee, data.platform_fee,
       data.discount || 0, data.grand_total,
       data.pickup_code || null, data.notes || null,
       data.payment_method]
    );
    return result.insertId;
  }

  static async insertItems(conn, items) {
    for (const item of items) {
      await conn.execute(
        `INSERT INTO order_items
           (order_id, inventory_id, product_id, product_name_snapshot, unit_price_snapshot, quantity, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [item.order_id, item.inventory_id, item.product_id,
         item.product_name, item.unit_price, item.quantity,
         item.unit_price * item.quantity]
      );
    }
  }

  static async updateStatus(orderId, status) {
    await this.execute(
      'UPDATE orders SET order_status = ?, updated_at = NOW() WHERE order_id = ?',
      [status, orderId]
    );
  }

  static async updatePaymentStatus(orderId, paymentStatus) {
    await this.execute(
      'UPDATE orders SET payment_status = ?, updated_at = NOW() WHERE order_id = ?',
      [paymentStatus, orderId]
    );
  }
}

module.exports = OrderModel;
