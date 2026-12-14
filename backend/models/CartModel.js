const BaseModel = require('./BaseModel');

class CartModel extends BaseModel {

  static async findByCustomerAndStore(customerId, storeId) {
    const rows = await this.query(
      'SELECT * FROM carts WHERE customer_id = ? AND store_id = ?',
      [customerId, storeId]
    );
    return rows[0] || null;
  }

  static async findByCustomer(customerId) {
    const rows = await this.query(
      `SELECT c.*, s.store_name FROM carts c
       JOIN stores s ON s.store_id = c.store_id
       WHERE c.customer_id = ? ORDER BY c.updated_at DESC LIMIT 1`,
      [customerId]
    );
    return rows[0] || null;
  }

  static async getItems(cartId) {
    return this.query(
      `SELECT ci.*, si.price AS current_price, si.quantity_available, si.availability_status,
              p.name, p.unit, p.image_url, si.unit_label
       FROM cart_items ci
       JOIN store_inventory si ON si.inventory_id = ci.inventory_id
       JOIN products p ON p.product_id = si.product_id
       WHERE ci.cart_id = ?`,
      [cartId]
    );
  }

  static async createCart(customerId, storeId) {
    const result = await this.execute(
      'INSERT INTO carts (customer_id, store_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE updated_at = NOW()',
      [customerId, storeId]
    );
    if (result.insertId) return result.insertId;
    // ON DUPLICATE – fetch existing
    const rows = await this.query(
      'SELECT cart_id FROM carts WHERE customer_id = ? AND store_id = ?',
      [customerId, storeId]
    );
    return rows[0].cart_id;
  }

  static async upsertItem(cartId, inventoryId, quantity, unitPrice) {
    await this.execute(
      `INSERT INTO cart_items (cart_id, inventory_id, quantity, unit_price_snapshot)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE quantity = ?, unit_price_snapshot = ?, added_at = NOW()`,
      [cartId, inventoryId, quantity, unitPrice, quantity, unitPrice]
    );
  }

  static async updateItemQty(cartItemId, quantity) {
    await this.execute('UPDATE cart_items SET quantity = ? WHERE cart_item_id = ?', [quantity, cartItemId]);
  }

  static async deleteItem(cartItemId) {
    await this.execute('DELETE FROM cart_items WHERE cart_item_id = ?', [cartItemId]);
  }

  static async clearCart(cartId) {
    await this.execute('DELETE FROM cart_items WHERE cart_id = ?', [cartId]);
    await this.execute('DELETE FROM carts WHERE cart_id = ?', [cartId]);
  }

  static async deleteByCustomer(customerId) {
    const cart = await this.findByCustomer(customerId);
    if (!cart) return;
    await this.clearCart(cart.cart_id);
  }

  static async getCartWithDetails(customerId) {
    const cart = await this.findByCustomer(customerId);
    if (!cart) return null;
    const items = await this.getItems(cart.cart_id);
    return {
      cart_id: cart.cart_id,
      store_id: cart.store_id,
      store_name: cart.store_name,
      items,
    };
  }

  static async addItem(customerId, inventoryId, quantity = 1) {
    const invRows = await this.query(
      'SELECT inventory_id, store_id, price, quantity_available, availability_status, is_listed FROM store_inventory WHERE inventory_id = ?',
      [inventoryId]
    );
    const inv = invRows[0];
    if (!inv || !inv.is_listed) {
      throw Object.assign(new Error('Product not available'), { statusCode: 404 });
    }
    if (inv.availability_status === 'out_of_stock' || inv.quantity_available < quantity) {
      throw Object.assign(new Error(`Only ${inv.quantity_available} units available`), { statusCode: 409 });
    }

    const existingCart = await this.findByCustomer(customerId);
    if (existingCart && existingCart.store_id !== inv.store_id) {
      throw Object.assign(
        new Error('Your cart contains items from another store. Please clear your cart first.'),
        { statusCode: 409 }
      );
    }

    const cartId = existingCart ? existingCart.cart_id : await this.createCart(customerId, inv.store_id);
    const existingItem = await this.query(
      'SELECT cart_item_id, quantity FROM cart_items WHERE cart_id = ? AND inventory_id = ?',
      [cartId, inventoryId]
    );
    const newQty = existingItem[0] ? existingItem[0].quantity + Number(quantity) : Number(quantity);
    if (newQty > inv.quantity_available) {
      throw Object.assign(new Error(`Only ${inv.quantity_available} units available`), { statusCode: 409 });
    }

    await this.upsertItem(cartId, inventoryId, newQty, inv.price);
    return this.getCartWithDetails(customerId);
  }

  static async updateQuantity(cartItemId, quantity, customerId = null) {
    const rows = await this.query(
      `SELECT ci.cart_item_id, ci.cart_id, ci.inventory_id, c.customer_id, si.quantity_available
       FROM cart_items ci
       JOIN carts c ON c.cart_id = ci.cart_id
       JOIN store_inventory si ON si.inventory_id = ci.inventory_id
       WHERE ci.cart_item_id = ?`,
      [cartItemId]
    );
    const item = rows[0];
    if (!item || (customerId && item.customer_id !== customerId)) {
      throw Object.assign(new Error('Cart item not found'), { statusCode: 404 });
    }
    if (quantity > item.quantity_available) {
      throw Object.assign(new Error(`Only ${item.quantity_available} units available`), { statusCode: 409 });
    }
    await this.updateItemQty(cartItemId, quantity);
  }

  static async removeItem(cartItemId, customerId = null) {
    const rows = await this.query(
      `SELECT ci.cart_item_id, ci.cart_id, c.customer_id
       FROM cart_items ci
       JOIN carts c ON c.cart_id = ci.cart_id
       WHERE ci.cart_item_id = ?`,
      [cartItemId]
    );
    const item = rows[0];
    if (!item || (customerId && item.customer_id !== customerId)) {
      throw Object.assign(new Error('Cart item not found'), { statusCode: 404 });
    }
    await this.deleteItem(cartItemId);
    const remaining = await this.query('SELECT COUNT(*) AS cnt FROM cart_items WHERE cart_id = ?', [item.cart_id]);
    if (remaining[0].cnt === 0) {
      await this.execute('DELETE FROM carts WHERE cart_id = ?', [item.cart_id]);
    }
  }
}

module.exports = CartModel;
