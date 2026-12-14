const BaseModel = require('./BaseModel');

class InventoryModel extends BaseModel {

  static async listByStore(storeId, { categorySlug, categoryId, q, inStockOnly, includeUnlisted = false, page = 1, limit = 48 } = {}) {
    const conditions = ['si.store_id = ?', 'p.is_active = 1'];
    const params     = [storeId];
    if (!includeUnlisted) {
      conditions.push('si.is_listed = 1');
    }
    if (categorySlug) {
      conditions.push('c.slug = ?'); params.push(categorySlug);
    }
    if (categoryId) {
      conditions.push('p.category_id = ?'); params.push(categoryId);
    }
    if (inStockOnly) {
      conditions.push("si.availability_status != 'out_of_stock'");
    }
    if (q) {
      conditions.push('(p.name LIKE ? OR p.brand LIKE ?)');
      params.push(`%${q}%`, `%${q}%`);
    }
    const sql = `SELECT si.inventory_id, si.store_id, si.product_id, si.price,
                        si.quantity_available, si.unit_label, si.availability_status, si.is_listed,
                        p.name, p.brand, p.unit, p.image_url, p.avg_rating, p.review_count,
                        p.category_id, c.name AS category_name, c.slug AS category_slug
                 FROM store_inventory si
                 JOIN products p ON p.product_id = si.product_id
                 JOIN categories c ON c.category_id = p.category_id
                 WHERE ${conditions.join(' AND ')}
                 ORDER BY c.display_order, p.name`;
    return this.paginate(sql, params, { page, limit });
  }

  static async findById(inventoryId) {
    const rows = await this.query(
      `SELECT si.*, p.name, p.brand, p.unit, p.image_url, p.description, p.avg_rating
       FROM store_inventory si JOIN products p ON p.product_id = si.product_id
       WHERE si.inventory_id = ?`,
      [inventoryId]
    );
    return rows[0] || null;
  }

  static async findByStoreAndProduct(storeId, productId) {
    const rows = await this.query(
      'SELECT * FROM store_inventory WHERE store_id = ? AND product_id = ?',
      [storeId, productId]
    );
    return rows[0] || null;
  }

  static async create(storeId, { productId, price, quantity, unitLabel, isListed = 1 }) {
    const availStatus = quantity <= 0 ? 'out_of_stock'
                      : quantity <= 5 ? 'low_stock' : 'in_stock';
    const result = await this.execute(
      `INSERT INTO store_inventory (store_id, product_id, price, quantity_available, unit_label, availability_status, is_listed)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [storeId, productId, price, quantity, unitLabel || null, availStatus, isListed ? 1 : 0]
    );
    return result.insertId;
  }

  static async update(inventoryId, { price, quantity, unitLabel, isListed }) {
    const fields = []; const values = [];
    if (price     !== undefined) { fields.push('price = ?');               values.push(price);     }
    if (quantity  !== undefined) {
      const status = quantity <= 0 ? 'out_of_stock' : quantity <= 5 ? 'low_stock' : 'in_stock';
      fields.push('quantity_available = ?', 'availability_status = ?');
      values.push(quantity, status);
    }
    if (unitLabel !== undefined) { fields.push('unit_label = ?');          values.push(unitLabel); }
    if (isListed  !== undefined) { fields.push('is_listed = ?');           values.push(isListed ? 1 : 0); }
    if (!fields.length) return;
    values.push(inventoryId);
    await this.execute(`UPDATE store_inventory SET ${fields.join(', ')}, updated_at = NOW() WHERE inventory_id = ?`, values);
  }

  static async decrementStock(conn, inventoryId, qty) {
    const [rows] = await conn.execute(
      'SELECT quantity_available FROM store_inventory WHERE inventory_id = ? FOR UPDATE',
      [inventoryId]
    );
    if (!rows[0]) throw Object.assign(new Error('Product not found'), { statusCode: 404 });
    const current = rows[0].quantity_available;
    if (current < qty) throw Object.assign(new Error(`Only ${current} units available`), { statusCode: 409 });
    const newQty   = current - qty;
    const newStatus = newQty <= 0 ? 'out_of_stock' : newQty <= 5 ? 'low_stock' : 'in_stock';
    await conn.execute(
      `UPDATE store_inventory SET quantity_available = ?, availability_status = ?,
       is_listed = IF(? <= 0, 0, is_listed), updated_at = NOW() WHERE inventory_id = ?`,
      [newQty, newStatus, newQty, inventoryId]
    );
    return { previousQty: current, newQty, newStatus };
  }

  static async incrementStock(conn, inventoryId, qty) {
    const [rows] = await conn.execute(
      'SELECT quantity_available FROM store_inventory WHERE inventory_id = ? FOR UPDATE',
      [inventoryId]
    );
    if (!rows[0]) return;
    const newQty    = rows[0].quantity_available + qty;
    const lowThresh = parseInt(process.env.LOW_STOCK_THRESHOLD || '5', 10);
    const newStatus = newQty <= 0 ? 'out_of_stock' : newQty <= lowThresh ? 'low_stock' : 'in_stock';
    await conn.execute(
      'UPDATE store_inventory SET quantity_available = ?, availability_status = ?, is_listed = 1, updated_at = NOW() WHERE inventory_id = ?',
      [newQty, newStatus, inventoryId]
    );
  }

  static async lowStock(storeId) {
    return this.query(
      `SELECT si.*, p.name AS product_name FROM store_inventory si
       JOIN products p ON p.product_id = si.product_id
       WHERE si.store_id = ? AND si.availability_status IN ('low_stock','out_of_stock')
       ORDER BY si.quantity_available ASC`,
      [storeId]
    );
  }

  static async delete(inventoryId) {
    await this.execute('DELETE FROM store_inventory WHERE inventory_id = ?', [inventoryId]);
  }
}

module.exports = InventoryModel;
