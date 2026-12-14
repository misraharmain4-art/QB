/**
 * BaseModel – thin wrapper around mysql2 pool.
 * All models extend this for consistent query patterns.
 */

const { pool } = require('../config/database');

class BaseModel {
  static get pool() { return pool; }

  /** Execute a SELECT-style query. Returns rows array. */
  static async query(sql, params = []) {
    const [rows] = await pool.execute(sql, params);
    return rows;
  }

  /** Execute an INSERT/UPDATE/DELETE. Returns the ResultSetHeader. */
  static async execute(sql, params = []) {
    const [result] = await pool.execute(sql, params);
    return result;
  }

  /** Get a raw connection for transaction use. */
  static async getConnection() {
    return pool.getConnection();
  }

  /** Find one row by an arbitrary WHERE clause. */
  static async findOne(table, where = {}) {
    const keys   = Object.keys(where);
    const clause = keys.map(k => `${k} = ?`).join(' AND ');
    const values = keys.map(k => where[k]);
    const [rows] = await pool.execute(`SELECT * FROM ${table} WHERE ${clause} LIMIT 1`, values);
    return rows[0] || null;
  }

  /** Paginate helper. Returns { rows, total, page, pages }. */
  static async paginate(sql, params, { page = 1, limit = 20 } = {}) {
    const offset  = (page - 1) * limit;
    const countSql = `SELECT COUNT(*) AS total FROM (${sql}) AS sub`;
    const [[{ total }]] = await pool.execute(countSql, params);
    const [rows]        = await pool.execute(`${sql} LIMIT ${limit} OFFSET ${offset}`, params);
    return { rows, total, page, limit, pages: Math.ceil(total / limit) };
  }
}

module.exports = BaseModel;
