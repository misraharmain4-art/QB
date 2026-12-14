# QuickBasket – Deployment Architecture
Version 1.0 | Phase 1

---

## 1. Stack Summary

| Layer | Technology | Hosting |
|-------|-----------|---------|
| Frontend | React 18 + Vite + Tailwind CSS | Vercel (CDN) |
| Backend API | Node.js 20 + Express.js | Railway.app or Render.com |
| Real-time | Socket.IO (same Express process) | Same as backend |
| Database | MySQL 8 | PlanetScale / Aiven / Railway MySQL |
| Image Storage | Cloudinary (SDK upload) | Cloudinary CDN |
| Auth (OAuth) | Google OAuth 2.0 | Google Cloud Console |
| Maps | Google Maps JS API + Places + Distance Matrix | Google Cloud Console |
| Payment | Razorpay | Razorpay Dashboard |
| Email | SendGrid / SMTP | SendGrid / Gmail SMTP |

---

## 2. Environment Variables

### Frontend  (prefix `VITE_`)

```env
VITE_API_URL=https://api.quickbasket.in/api/v1
VITE_SOCKET_URL=https://api.quickbasket.in
VITE_GOOGLE_MAPS_API_KEY=your_google_maps_key
VITE_RAZORPAY_KEY_ID=rzp_live_xxxxxxxxxx
```

### Backend

```env
# Server
NODE_ENV=production
PORT=5000

# Database
DB_HOST=your_mysql_host
DB_PORT=3306
DB_NAME=quickbasket_db
DB_USER=quickbasket_user
DB_PASSWORD=your_db_password
DB_SSL=true

# JWT
JWT_ACCESS_SECRET=your_256bit_access_secret
JWT_REFRESH_SECRET=your_256bit_refresh_secret
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Google OAuth
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_CALLBACK_URL=https://api.quickbasket.in/api/v1/auth/google/callback

# Razorpay
RAZORPAY_KEY_ID=rzp_live_xxxxxxxxxx
RAZORPAY_KEY_SECRET=your_razorpay_secret
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret

# Cloudinary
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# Email
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=your_sendgrid_api_key
EMAIL_FROM=noreply@quickbasket.in

# App
FRONTEND_URL=https://quickbasket.in
LOW_STOCK_THRESHOLD=5
ASSIGNMENT_TIMEOUT_MINUTES=5
```

---

## 3. Vercel Configuration (Frontend)

File: `vercel.json` at the repo root (or in `/frontend`)

```json
{
  "version": 2,
  "builds": [
    {
      "src": "frontend/package.json",
      "use": "@vercel/static-build",
      "config": { "distDir": "dist" }
    }
  ],
  "routes": [
    { "src": "/api/(.*)", "dest": "https://api.quickbasket.in/api/$1" },
    { "src": "/(.*)", "dest": "/index.html" }
  ]
}
```

**React Router SPA redirect**: the last route ensures deep links work
(React Router handles routing client-side).

---

## 4. Backend Hosting (Railway)

1. Push repository to GitHub.
2. Create a Railway project → "Deploy from GitHub repo".
3. Set root directory to `/backend`.
4. Add all backend environment variables in Railway dashboard.
5. Railway auto-detects `package.json` → runs `npm start` (`node server.js`).
6. Add a custom domain: `api.quickbasket.in` → point DNS CNAME to Railway URL.
7. Railway provides automatic HTTPS.

**Why not Vercel Functions for the backend?**
Socket.IO requires a persistent WebSocket connection. Vercel serverless
functions time out at 10–60 s and do not hold TCP state. Railway and Render
provide always-on Node.js processes.

---

## 5. Database Setup (PlanetScale or Aiven)

### Option A: PlanetScale (MySQL-compatible, free tier available)

```bash
# Install PlanetScale CLI
pscale auth login
pscale database create quickbasket --region ap-south

# Run schema
pscale shell quickbasket main < database/schema.sql
pscale shell quickbasket main < database/seed.sql

# Get connection string for production
pscale connect quickbasket main --port 3309
# Use DB_HOST=127.0.0.1, DB_PORT=3309 in Railway via PlanetScale DB branch
```

### Option B: Aiven MySQL

1. Create a MySQL 8 service on aiven.io (free trial / hobbyist tier).
2. Download the CA certificate.
3. Set `DB_SSL=true` and add `DB_SSL_CA` path or base64 content.
4. Run schema and seed files via MySQL client.

---

## 6. Google Cloud Console Setup

### Google OAuth

1. Go to console.cloud.google.com → APIs & Services → Credentials.
2. Create OAuth 2.0 Client ID → Web application.
3. Authorised JavaScript origins:
   - `http://localhost:5173` (dev)
   - `https://quickbasket.in` (prod)
4. Authorised redirect URIs:
   - `http://localhost:5000/api/v1/auth/google/callback`
   - `https://api.quickbasket.in/api/v1/auth/google/callback`
5. Copy Client ID and Client Secret → add to environment variables.

### Google Maps API

1. Create an API key in Google Cloud Console.
2. Enable these APIs:
   - Maps JavaScript API
   - Places API
   - Geocoding API
   - Distance Matrix API
3. Restrict the key:
   - Frontend key: HTTP referrers → `quickbasket.in/*` and `localhost:5173/*`
   - Backend key: IP addresses → Railway/Render server IPs
4. Set billing alert (Distance Matrix has per-request cost).

---

## 7. Razorpay Setup

1. Create account at razorpay.com.
2. Use Test mode during development (key prefix: `rzp_test_`).
3. Switch to Live mode for production (`rzp_live_`).
4. In Razorpay Dashboard → Settings → Webhooks:
   - URL: `https://api.quickbasket.in/api/v1/payments/webhook`
   - Events: `payment.captured`, `payment.failed`, `refund.processed`
   - Copy the webhook secret to `RAZORPAY_WEBHOOK_SECRET`.
5. Razorpay requires KYC for live mode.

---

## 8. Cloudinary Setup

1. Create a free Cloudinary account.
2. Go to Dashboard → copy Cloud Name, API Key, API Secret.
3. Create upload presets for:
   - `store_images` (unsigned preset for direct upload, or signed via backend)
   - `product_images`
   - `avatars`
4. Backend uses signed uploads (more secure); never expose API Secret to frontend.

---

## 9. Production Build Commands

```bash
# Install all dependencies
cd frontend && npm install
cd ../backend && npm install

# Build frontend
cd frontend && npm run build
# Output: frontend/dist/

# Backend does not need a build step (plain Node.js)
# Start: node backend/server.js
```

---

## 10. GitHub → Vercel Deployment (Frontend)

1. Push code to GitHub.
2. Connect GitHub repo to Vercel.
3. Set Framework: Vite.
4. Root directory: `frontend`.
5. Build command: `npm run build`.
6. Output directory: `dist`.
7. Add all `VITE_*` environment variables in Vercel dashboard.
8. Every push to `main` triggers automatic deployment.

---

## 11. Development vs Production Configuration

| Setting | Development | Production |
|---------|-------------|------------|
| API URL | `http://localhost:5000/api/v1` | `https://api.quickbasket.in/api/v1` |
| DB | Local MySQL or Docker | PlanetScale / Aiven |
| Razorpay | Test keys (`rzp_test_*`) | Live keys (`rzp_live_*`) |
| Google OAuth | localhost origins | Production origins |
| Maps key | Dev key (unrestricted) | Restricted key |
| HTTPS | HTTP (local) | HTTPS enforced |
| Cloudinary | Shared dev environment | Separate production environment |
| Email | Mailtrap (catch all) | SendGrid (real delivery) |

---

## 12. Checklist Before Production Launch

- [ ] All `VITE_*` env vars set in Vercel
- [ ] All backend env vars set in Railway
- [ ] Database schema + seed verified on production DB
- [ ] Google OAuth redirect URIs updated
- [ ] Razorpay live keys activated (KYC complete)
- [ ] Cloudinary API keys rotated from dev
- [ ] Webhook secret set and verified
- [ ] Rate limiting active
- [ ] CORS restricted to `https://quickbasket.in`
- [ ] `.env` file never committed (verify `.gitignore`)
- [ ] Error logging service configured (e.g., Sentry)
- [ ] Admin account created securely in production DB
