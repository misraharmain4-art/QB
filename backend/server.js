/**
 * QuickBasket – HTTP server entry point
 * Creates the HTTP server, attaches Socket.IO, and starts listening.
 */

require('dotenv').config();
const http       = require('http');
const { Server } = require('socket.io');
const app        = require('./app');
const { testConnection, closePool } = require('./config/database');
const { verifyAccessToken } = require('./utils/jwtHelper');
const OrderModel = require('./models/OrderModel');
const OrderService = require('./services/OrderService');
const ExpiryService = require('./services/ExpiryService');
const logger     = require('./utils/logger');

const PORT = process.env.PORT || 5000;

const server = http.createServer(app);

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

// ── Socket.IO ─────────────────────────────────────────────────────────────────
const io = new Server(server, {
  cors: {
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin) || /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)) {
        return cb(null, true);
      }
      cb(new Error(`Socket CORS: origin ${origin} not allowed`));
    },
    methods: ['GET', 'POST'],
    credentials: true,
  },
  transports: ['websocket', 'polling'],
});

// Attach io to app so controllers can emit events
app.set('io', io);
OrderService.setIO(io);

// Socket handlers (implemented in Phase 11)
// require('./sockets/trackingSocket')(io);
// require('./sockets/notificationSocket')(io);

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next();
  try {
    socket.user = verifyAccessToken(token);
  } catch {
    /* allow anonymous connection, but room joins require socket.user */
  }
  return next();
});

io.on('connection', (socket) => {
  logger.info(`Socket connected: ${socket.id}`);

  socket.on('join_order', async (orderId) => {
    if (!socket.user || !orderId) return;
    try {
      const order = await OrderModel.findById(orderId);
      if (!order) return;
      const uid = socket.user.user_id;
      const role = socket.user.role;
      const allowed =
        role === 'admin' ||
        order.customer_id === uid ||
        order.owner_user_id === uid ||
        order.delivery_partner_id === uid;
      if (allowed) {
        socket.join(`order:${orderId}`);
      }
    } catch (err) {
      logger.error('Socket join_order error:', err.message);
    }
  });

  socket.on('leave_order', (orderId) => {
    if (orderId) socket.leave(`order:${orderId}`);
  });

  socket.on('disconnect', () => {
    logger.info(`Socket disconnected: ${socket.id}`);
  });
});

// ── Startup ───────────────────────────────────────────────────────────────────
async function start() {
  try {
    // Test database connection
    await testConnection();
    
    // Start server
    server.listen(PORT, () => {
      logger.info(`🚀 QuickBasket API running on port ${PORT} [${process.env.NODE_ENV || 'development'}]`);
      logger.info(`📡 Frontend: ${process.env.FRONTEND_URL || 'http://localhost:5173'}`);
    });

    // Scheduled background expiry checker (runs once after startup & every hour)
    if (process.env.NODE_ENV !== 'test') {
      const runScheduledExpiry = () => {
        ExpiryService.runExpiryCheck()
          .then((r) => logger.info(`Scheduled expiry scan: checked=${r.checked}, expired=${r.expiredCount}, newAlerts=${r.alertCount}`))
          .catch((e) => logger.warn('Scheduled expiry scan skipped:', e.message));
      };
      setTimeout(runScheduledExpiry, 5000).unref();
      setInterval(runScheduledExpiry, 60 * 60 * 1000).unref();
    }

    // Handle EADDRINUSE error
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        logger.error(`❌ Port ${PORT} is already in use`);
        logger.error('💡 Fix: Kill the process using the port or change PORT in .env');
        process.exit(1);
      } else {
        logger.error('Server error:', err.message);
        process.exit(1);
      }
    });
  } catch (err) {
    logger.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

start();

// Graceful shutdown
const shutdown = async (signal) => {
  logger.info(`${signal} received – shutting down gracefully`);
  
  server.close(async () => {
    logger.info('HTTP server closed');
    
    // Close database pool
    await closePool();
    
    // Close Socket.IO
    io.close(() => {
      logger.info('Socket.IO closed');
      process.exit(0);
    });
  });
  
  // Force shutdown after 10 seconds
  setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

module.exports = { server, io }; // Exported for tests
