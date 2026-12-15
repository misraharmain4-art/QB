const { pool } = require('../config/database');
const logger = require('../utils/logger');

class ExpiryService {
  static classifyDaysLeft(daysLeft) {
    if (daysLeft < 0) return 'expired';
    if (daysLeft === 0) return 'expiring_today';
    if (daysLeft <= 7) return 'critical';
    if (daysLeft <= 30) return 'expiring_soon';
    return 'fresh';
  }

  /**
   * Scan all active batches, update expiry status, block expired stock, and create non-duplicate alerts.
   */
  static async runExpiryCheck() {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [batches] = await conn.query(
        `SELECT b.*, DATEDIFF(b.expiry_date, CURDATE()) AS days_left, p.name AS product_name
         FROM inventory_batches b
         JOIN products p ON p.product_id = b.product_id
         WHERE b.status != 'disposed'`
      );

      let expiredCount = 0;
      let alertCount = 0;

      for (const b of batches) {
        const nextStatus = this.classifyDaysLeft(b.days_left);
        if (nextStatus !== b.status) {
          await conn.execute('UPDATE inventory_batches SET status = ?, updated_at = NOW() WHERE batch_id = ?', [
            nextStatus,
            b.batch_id,
          ]);
        }

        if (nextStatus === 'expired') {
          expiredCount++;
        }

        const thresholds = [30, 15, 7, 3, 0, -1];
        for (const t of thresholds) {
          if ((t >= 0 && b.days_left <= t && b.days_left >= 0) || (t === -1 && b.days_left < 0)) {
            const msg =
              b.days_left < 0
                ? `${b.product_name} (Batch ${b.batch_number}) has EXPIRED`
                : b.days_left === 0
                  ? `${b.product_name} (Batch ${b.batch_number}) expires TODAY`
                  : `${b.product_name} (Batch ${b.batch_number}) expires in ${b.days_left} day(s)`;
            const [ins] = await conn.execute(
              `INSERT IGNORE INTO expiry_alerts (batch_id, store_id, threshold_days, message)
               VALUES (?, ?, ?, ?)`,
              [b.batch_id, b.store_id, t, msg]
            );
            if (ins.affectedRows > 0) alertCount++;
            break;
          }
        }
      }

      await conn.commit();
      return { checked: batches.length, expiredCount, alertCount };
    } catch (err) {
      await conn.rollback();
      logger.error('ExpiryService.runExpiryCheck error:', err);
      throw err;
    } finally {
      conn.release();
    }
  }

  /**
   * FEFO: Allocate quantity from valid non-expired batches with earliest expiry_date first.
   * If a product has tracked batches in the store, blocks overselling/expired stock.
   */
  static async allocateFEFO(conn, storeId, productId, qtyNeeded, orderId = null) {
    const [[batchCount]] = await conn.query(
      'SELECT COUNT(*) AS cnt FROM inventory_batches WHERE store_id = ? AND product_id = ?',
      [storeId, productId]
    );
    if (!batchCount || Number(batchCount.cnt) === 0) {
      return [];
    }

    const [batches] = await conn.query(
      `SELECT * FROM inventory_batches
       WHERE store_id = ? AND product_id = ? AND status NOT IN ('expired','disposed')
         AND expiry_date >= CURDATE() AND available_qty > 0
       ORDER BY expiry_date ASC FOR UPDATE`,
      [storeId, productId]
    );

    const totalValid = batches.reduce((sum, b) => sum + Number(b.available_qty || 0), 0);
    if (totalValid < qtyNeeded) {
      throw Object.assign(
        new Error(totalValid === 0 ? 'Product batches are expired or out of stock' : `Only ${totalValid} non-expired units available`),
        { statusCode: 409 }
      );
    }

    let remaining = qtyNeeded;
    const allocations = [];

    for (const b of batches) {
      if (remaining <= 0) break;
      const take = Math.min(remaining, b.available_qty);
      await conn.execute(
        'UPDATE inventory_batches SET available_qty = available_qty - ?, reserved_qty = reserved_qty + ? WHERE batch_id = ?',
        [take, take, b.batch_id]
      );
      if (orderId) {
        await conn.execute(
          `INSERT INTO order_batch_allocations (order_id, batch_id, product_id, quantity)
           VALUES (?, ?, ?, ?)`,
          [orderId, b.batch_id, productId, take]
        );
      }
      allocations.push({ batch_id: b.batch_id, product_id: productId, quantity: take });
      remaining -= take;
    }

    return allocations;
  }

  /**
   * Release reserved FEFO batch quantities when an order is cancelled (only for still-valid batches).
   */
  static async releaseOrderAllocations(conn, orderId) {
    const [rows] = await conn.query(
      `SELECT oba.allocation_id, oba.batch_id, oba.quantity, b.expiry_date, b.status
       FROM order_batch_allocations oba
       JOIN inventory_batches b ON b.batch_id = oba.batch_id
       WHERE oba.order_id = ? AND oba.released = 0`,
      [orderId]
    );
    for (const r of rows) {
      const stillValid = r.status !== 'expired' && r.status !== 'disposed' && new Date(r.expiry_date) >= new Date(new Date().toDateString());
      if (stillValid) {
        await conn.execute(
          'UPDATE inventory_batches SET available_qty = available_qty + ?, reserved_qty = GREATEST(0, reserved_qty - ?) WHERE batch_id = ?',
          [r.quantity, r.quantity, r.batch_id]
        );
      } else {
        await conn.execute(
          'UPDATE inventory_batches SET reserved_qty = GREATEST(0, reserved_qty - ?) WHERE batch_id = ?',
          [r.quantity, r.batch_id]
        );
      }
      await conn.execute('UPDATE order_batch_allocations SET released = 1 WHERE allocation_id = ?', [r.allocation_id]);
    }
  }
}

module.exports = ExpiryService;
