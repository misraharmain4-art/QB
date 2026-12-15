/**
 * QuickBasket – Express application setup
 * Routes, middleware, security headers.
 * server.js handles HTTP server creation + Socket.IO attachment.
 */

require('dotenv').config();
const express      = require('express');
const cors         = require('cors');
const helmet       = require('helmet');
const compression  = require('compression');
const morgan       = require('morgan');
const cookieParser = require('cookie-parser');
const passport     = require('passport');

const { apiLimiter }  = require('./middleware/rateLimiter');
const errorHandler    = require('./middleware/errorHandler');
const logger          = require('./utils/logger');

// ── Route imports ────────────────────────────────────────────────────────────
const routes = require('./routes');

require('./config/passport'); // Passport Google strategy

const app = express();

// ── Security headers ──────────────────────────────────────────────────────────
app.use(
  helmet({
    crossOriginEmbedderPolicy: false, // Allow Google Maps iframes
    contentSecurityPolicy: false,     // Set per-environment if needed
  })
);

// ── CORS ──────────────────────────────────────────────────────────────────────
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
const isAllowedOrigin = (origin) =>
  !origin ||
  allowedOrigins.includes(origin) ||
  /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin);

app.use(
  cors({
    origin: (origin, cb) => {
      if (isAllowedOrigin(origin)) return cb(null, true);
      cb(new Error(`CORS: origin ${origin} not allowed`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })
);

// ── Body parsing ──────────────────────────────────────────────────────────────
// Raw body needed for Razorpay webhook HMAC verification – must come BEFORE json()
app.use('/api/v1/payments/webhook', express.raw({ type: 'application/json' }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());
app.use(compression());

// ── HTTP request logging ──────────────────────────────────────────────────────
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev', { stream: { write: (msg) => logger.info(msg.trim()) } }));
}

// ── Passport ──────────────────────────────────────────────────────────────────
app.use(passport.initialize());

// ── Rate limiting ─────────────────────────────────────────────────────────────
app.use('/api/v1', apiLimiter);

// ── Root & Health check ───────────────────────────────────────────────────────
app.get('/', (req, res) => {
  const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').split(',')[0].trim();
  if (req.accepts(['json', 'html']) === 'html') {
    return res.status(200).send(`<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>QuickBasket API</title>
    <style>
      body { font-family: Inter, system-ui, sans-serif; background: #f8faf9; color: #111827; display: grid; place-items: center; min-height: 100vh; margin: 0; }
      .card { background: #fff; border: 1px solid #e5e7eb; border-radius: 16px; padding: 32px; max-width: 440px; text-align: center; box-shadow: 0 10px 25px rgba(0,0,0,.05); }
      .badge { display: inline-block; background: #e8f7ef; color: #168A50; font-weight: 700; font-size: 12px; padding: 4px 12px; border-radius: 999px; margin-bottom: 12px; }
      h1 { margin: 0 0 8px; font-size: 22px; }
      p { color: #6b7280; font-size: 14px; line-height: 1.5; margin: 0 0 20px; }
      a.btn { display: inline-block; background: #168A50; color: #fff; text-decoration: none; font-weight: 600; padding: 11px 20px; border-radius: 10px; }
      .links { margin-top: 16px; font-size: 12px; color: #6b7280; }
      .links a { color: #168A50; text-decoration: none; }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="badge">● API ONLINE · PORT ${process.env.PORT || 5001}</div>
      <h1>QuickBasket Backend API</h1>
      <p>The REST API and Socket.IO server are running. Open the QuickBasket storefront and dashboards in the frontend app:</p>
      <a class="btn" href="${frontendUrl}">Open QuickBasket App →</a>
      <div class="links">Health: <a href="/health">/health</a> · API: <a href="/api/v1/health">/api/v1/health</a></div>
    </div>
  </body>
</html>`);
  }
  return res.json({
    status: 'ok',
    service: 'QuickBasket API',
    frontend: frontendUrl,
    health: '/health',
    api: '/api/v1/health',
  });
});

app.get('/favicon.ico', (_req, res) => res.status(204).end());

app.get('/health', (_req, res) =>
  res.json({ status: 'ok', service: 'QuickBasket API', timestamp: new Date().toISOString() })
);

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/v1', routes);

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((_req, res) =>
  res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Route not found' } })
);

// ── Global error handler ──────────────────────────────────────────────────────
app.use(errorHandler);

module.exports = app;
