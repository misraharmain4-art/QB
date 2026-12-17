# QuickBasket – Production Deployment Guide

## 1. Frontend (Vercel)
`vercel.json` is preconfigured for `frontend/package.json` static Vite builds with filesystem-first routing and SPA fallback.
1. Import repository `https://github.com/misraharmain4-art/QB.git` into Vercel.
2. Set environment variables in Vercel Project Settings:
   - `VITE_API_URL=https://<your-backend-domain>/api/v1`
   - `VITE_SOCKET_URL=https://<your-backend-domain>`
   - `VITE_GOOGLE_MAPS_API_KEY=<your-restricted-browser-key>`
   - `VITE_RAZORPAY_KEY_ID=<your-razorpay-key-id>`
3. Deploy — `npm run build` outputs to `frontend/dist`.

## 2. Database (Managed MySQL 8)
1. Provision MySQL 8 (Aiven / RDS / Railway / PlanetScale).
2. Configure `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, and `DB_SSL=true`.
3. Run `node sync-db.js` from `backend/` to apply all 48 tables and reference data.
4. Schedule daily `mysqldump` backups of the `quickbasket` database.

## 3. Backend (Render / Railway / VPS + PM2)
1. Deploy `backend/` with `NODE_ENV=production` and `npm start` (`node server.js`).
2. Set `FRONTEND_URL` to your production Vercel URL(s) — `app.js` and Socket.IO also allow `*.vercel.app`.
3. Configure Razorpay webhook URL to `https://<your-backend-domain>/api/v1/payments/webhook` with `RAZORPAY_WEBHOOK_SECRET`.
4. Monitor `GET /health` and Winston logs (`backend/logs/`).
