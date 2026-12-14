const BaseModel = require('./BaseModel');
const { haversineDistance, getBoundingBox } = require('../utils/geoHelper');

class StoreModel extends BaseModel {

  static async findById(storeId) {
    const rows = await this.query(
      `SELECT s.*, u.name AS owner_name, u.email AS owner_email,
              c.city_name, sa.area_name
       FROM stores s
       JOIN users u ON u.user_id = s.owner_user_id
       LEFT JOIN cities c ON c.city_id = s.city_id
       LEFT JOIN service_areas sa ON sa.area_id = s.area_id
       WHERE s.store_id = ?`,
      [storeId]
    );
    return rows[0] || null;
  }

  static async findByOwner(ownerUserId) {
    const rows = await this.query(
      'SELECT * FROM stores WHERE owner_user_id = ? ORDER BY created_at DESC',
      [ownerUserId]
    );
    return rows[0] || null; // shopkeeper has one store (can extend later)
  }

  static async list({ cityId, lat, lng, sortBy = 'distance', q, category, deliveryEnabled, approvalStatus, allStatuses = false, page = 1, limit = 20 } = {}) {
    const conditions = ['s.is_active = 1'];
    const params     = [];
    if (cityId && (lat == null || lng == null)) {
      conditions.push('s.city_id = ?');
      params.push(cityId);
    }
    if (approvalStatus)  { conditions.push('s.approval_status = ?');  params.push(approvalStatus); }
    else if (!allStatuses) { conditions.push("s.approval_status = 'approved'"); }
    if (deliveryEnabled) { conditions.push('s.delivery_enabled = 1'); }
    if (category) {
      conditions.push(`EXISTS (
        SELECT 1 FROM store_inventory si
        JOIN products p ON p.product_id = si.product_id
        JOIN categories c ON c.category_id = p.category_id
        WHERE si.store_id = s.store_id AND si.is_listed = 1 AND c.slug = ?
      )`);
      params.push(category);
    }
    if (q) {
      conditions.push(`(s.store_name LIKE ? OR s.address_line LIKE ? OR EXISTS (
        SELECT 1 FROM store_inventory si
        JOIN products p ON p.product_id = si.product_id
        WHERE si.store_id = s.store_id AND si.is_listed = 1 AND p.name LIKE ?
      ))`);
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
    const orderClause = sortBy === 'name'
      ? 'ORDER BY s.store_name ASC'
      : 'ORDER BY s.avg_rating DESC, s.created_at DESC';

    const sql = `SELECT s.*, c.city_name, u.name AS owner_name, u.email AS owner_email
                 FROM stores s
                 JOIN users u ON u.user_id = s.owner_user_id
                 LEFT JOIN cities c ON c.city_id = s.city_id
                 WHERE ${conditions.join(' AND ')} ${orderClause}`;

    if (hasCoords) {
      const allRows = await this.query(sql, params);
      const enriched = allRows.map((s) => ({
        ...s,
        distance_km: parseFloat(haversineDistance(lat, lng, Number(s.latitude), Number(s.longitude)).toFixed(2)),
      }));
      if (sortBy === 'distance') {
        enriched.sort((a, b) => a.distance_km - b.distance_km);
      } else if (sortBy === 'rating') {
        enriched.sort((a, b) => Number(b.avg_rating) - Number(a.avg_rating));
      } else if (sortBy === 'name') {
        enriched.sort((a, b) => a.store_name.localeCompare(b.store_name));
      }
      const total = enriched.length;
      const offset = (page - 1) * limit;
      return {
        rows: enriched.slice(offset, offset + limit),
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
      };
    }

    return this.paginate(sql, params, { page, limit });
  }

  /** Returns approved stores within radiusKm of (lat, lng), sorted by distance. */
  static async findNearby({ lat, lng, radiusKm = 10, cityId } = {}) {
    const bbox = getBoundingBox(lat, lng, radiusKm);
    const params = [bbox.minLat, bbox.maxLat, bbox.minLng, bbox.maxLng];
    const conditions = ["s.approval_status = 'approved'", 's.is_active = 1',
      's.latitude BETWEEN ? AND ?', 's.longitude BETWEEN ? AND ?'];
    if (cityId) { conditions.push('s.city_id = ?'); params.push(cityId); }

    const rows = await this.query(
      `SELECT s.*, c.city_name FROM stores s
       LEFT JOIN cities c ON c.city_id = s.city_id
       WHERE ${conditions.join(' AND ')}`,
      params
    );

    return rows
      .map(s => ({
        ...s,
        distance_km: parseFloat(haversineDistance(lat, lng, Number(s.latitude), Number(s.longitude)).toFixed(2)),
      }))
      .filter(s => s.distance_km <= radiusKm)
      .sort((a, b) => a.distance_km - b.distance_km);
  }

  static async create(data) {
    const result = await this.execute(
      `INSERT INTO stores (owner_user_id, city_id, area_id, store_name, description, store_logo_url,
        address_line, pincode, latitude, longitude, phone,
        opens_at, closes_at, delivery_radius_km, delivery_enabled, pickup_enabled)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [data.owner_user_id, data.city_id, data.area_id || null, data.store_name, data.description || null,
       data.store_logo_url || null, data.address_line, data.pincode, data.latitude || 0, data.longitude || 0, data.phone || null,
       data.opens_at || '08:00:00', data.closes_at || '22:00:00',
       data.delivery_radius_km || 5, data.delivery_enabled ? 1 : 0, data.pickup_enabled ? 1 : 0]
    );
    return result.insertId;
  }

  static async update(storeId, data) {
    const fields = [];
    const values = [];
    const allowed = ['store_name','description','address_line','pincode','phone',
                     'opens_at','closes_at','delivery_radius_km','delivery_enabled',
                     'pickup_enabled','store_logo_url','latitude','longitude'];
    allowed.forEach(f => { if (data[f] !== undefined) { fields.push(`${f} = ?`); values.push(data[f]); } });
    if (!fields.length) return;
    values.push(storeId);
    await this.execute(`UPDATE stores SET ${fields.join(', ')}, updated_at = NOW() WHERE store_id = ?`, values);
  }

  static async updateApprovalStatus(storeId, status) {
    await this.execute('UPDATE stores SET approval_status = ?, updated_at = NOW() WHERE store_id = ?', [status, storeId]);
  }

  static async updateRating(storeId) {
    await this.execute(
      `UPDATE stores s SET
        avg_rating  = (SELECT COALESCE(AVG(overall_rating), 0) FROM store_reviews WHERE store_id = ? AND status = 'visible'),
        review_count = (SELECT COUNT(*) FROM store_reviews WHERE store_id = ? AND status = 'visible')
       WHERE s.store_id = ?`,
      [storeId, storeId, storeId]
    );
  }

  /** Get store inventory/products via store_inventory */
  static async getStoreInventory(storeId, filters = {}) {
    const InventoryModel = require('./InventoryModel');
    const result = await InventoryModel.listByStore(storeId, {
      categorySlug: filters.category,
      categoryId: filters.category_id,
      q: filters.q || filters.search,
      inStockOnly: filters.in_stock,
      includeUnlisted: filters.includeUnlisted,
      page: filters.page || 1,
      limit: filters.limit || 48,
    });
    return result.rows;
  }
}

module.exports = StoreModel;
