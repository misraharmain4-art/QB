const StoreModel = require('../models/StoreModel');
const geoHelper = require('../utils/geoHelper');
const logger = require('../utils/logger');

class StoreService {
  /**
   * Find stores near a location
   */
  static async findNearbyStores(latitude, longitude, radiusKm = 5) {
    try {
      return await StoreModel.findNearby({ lat: latitude, lng: longitude, radiusKm });
    } catch (error) {
      logger.error('Error finding nearby stores:', error);
      throw error;
    }
  }

  /**
   * Get store with inventory
   */
  static async getStoreWithInventory(storeId, filters = {}) {
    const store = await StoreModel.findById(storeId);
    if (!store) {
      throw Object.assign(new Error('Store not found'), { statusCode: 404 });
    }

    // Get inventory with optional filters
    const inventory = await StoreModel.getStoreInventory(storeId, filters);

    return {
      ...store,
      inventory
    };
  }

  /**
   * Update store operating hours
   */
  static async updateOperatingHours(storeId, operatingHours) {
    // Validate operating hours format
    const daysOfWeek = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    
    for (const day of daysOfWeek) {
      if (operatingHours[day]) {
        const { open, close } = operatingHours[day];
        if (!this.isValidTime(open) || !this.isValidTime(close)) {
          throw new Error(`Invalid time format for ${day}`);
        }
      }
    }

    return await StoreModel.update(storeId, {
      operating_hours: JSON.stringify(operatingHours)
    });
  }

  /**
   * Check if store is open
   */
  static isStoreOpen(store) {
    const now = new Date();
    const dayOfWeek = now.toLocaleLowerCase()
      .split(' ')[0]; // Get day name
    
    const operatingHours = JSON.parse(store.operating_hours || '{}');
    const todayHours = operatingHours[dayOfWeek];

    if (!todayHours || !todayHours.open) {
      return false;
    }

    const currentTime = now.toTimeString().slice(0, 5); // HH:MM
    return currentTime >= todayHours.open && currentTime <= todayHours.close;
  }

  /**
   * Validate time format (HH:MM)
   */
  static isValidTime(time) {
    return /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/.test(time);
  }

  /**
   * Calculate store revenue
   */
  static async getStoreRevenue(storeId, startDate, endDate) {
    const { db } = require('../config/database');
    
    const [rows] = await db.query(
      `SELECT 
        COUNT(o.order_id) as total_orders,
        SUM(o.subtotal) as gross_revenue,
        SUM(o.platform_fee) as platform_fees,
        SUM(o.subtotal - o.platform_fee) as net_revenue
       FROM orders o
       WHERE o.store_id = ?
         AND o.order_status = 'delivered'
         AND o.created_at BETWEEN ? AND ?`,
      [storeId, startDate, endDate]
    );

    return rows[0] || {
      total_orders: 0,
      gross_revenue: 0,
      platform_fees: 0,
      net_revenue: 0
    };
  }
}

module.exports = StoreService;
