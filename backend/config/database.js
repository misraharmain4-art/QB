/**
 * QuickBasket – MySQL connection pool
 * Uses mysql2/promise for async/await support.
 * Connection pool handles concurrency; set connectionLimit based on DB plan.
 */

const mysql = require('mysql2/promise');
const logger = require('../utils/logger');

const poolConfig = {
  host:               process.env.DB_HOST     || '127.0.0.1',
  port:               parseInt(process.env.DB_PORT || '3306', 10),
  database:           process.env.DB_NAME     || 'quickbasket',
  user:               process.env.DB_USER     || 'root',
  password:           process.env.DB_PASSWORD || '',
  waitForConnections: true,
  connectionLimit:    parseInt(process.env.DB_POOL_LIMIT || '10', 10),
  queueLimit:         0,
  enableKeepAlive:    true,
  keepAliveInitialDelay: 10000,
  allowPublicKeyRetrieval: true,
};

// Enable SSL for production databases (PlanetScale, Aiven)
if (process.env.DB_SSL === 'true') {
  poolConfig.ssl = { rejectUnauthorized: true };
}

const pool = mysql.createPool(poolConfig);

// Add error handler for pool
pool.on('error', (err) => {
  logger.error('MySQL pool error:', err);
  if (err.code === 'PROTOCOL_CONNECTION_LOST') {
    logger.warn('Database connection lost, pool will reconnect automatically');
  }
});

/**
 * Test the database connection on startup.
 * Returns promise so server can handle startup gracefully.
 */
async function testConnection() {
  try {
    const conn = await pool.getConnection();
    logger.info(`✅ MySQL connected → ${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME}`);
    
    // Test query to verify tables exist
    const [tables] = await conn.query('SHOW TABLES');
    logger.info(`✅ Found ${tables.length} database tables`);
    
    conn.release();
    return true;
  } catch (err) {
    logger.error(`❌ MySQL connection failed: ${err.message}`);
    
    if (err.code === 'ER_ACCESS_DENIED_ERROR') {
      logger.error('💡 Fix: Check DB_PASSWORD in backend/.env file');
    } else if (err.code === 'ER_BAD_DB_ERROR') {
      logger.error('💡 Fix: Database does not exist. Run: npm run setup-db');
    } else if (err.code === 'ECONNREFUSED') {
      logger.error('💡 Fix: MySQL service is not running. Start MySQL server.');
    }
    
    throw err;
  }
}

/**
 * Graceful shutdown - close all connections
 */
async function closePool() {
  try {
    await pool.end();
    logger.info('MySQL connection pool closed');
  } catch (err) {
    logger.error('Error closing pool:', err);
  }
}

module.exports = { pool, testConnection, closePool, db: pool };
