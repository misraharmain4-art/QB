/**
 * QuickBasket – HTTP server entry point
 * Creates the HTTP server, attaches Socket.IO, and starts listening.
 */

require('dotenv').config();
const http       = require('http');
const { Server } = require('socket.io');
const app        = require('./app');
const { testConnection, closePool } = require('./config/database');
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

// Socket handlers (implemented in Phase 11)
// require('./sockets/trackingSocket')(io);
// require('./sockets/notificationSocket')(io);

io.on('connection', (socket) => {
  logger.info(`Socket connected: ${socket.id}`);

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
