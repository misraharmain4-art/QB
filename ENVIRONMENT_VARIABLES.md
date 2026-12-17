# QuickBasket – Environment Variables Reference

Copy `.env.example` to `backend/.env` and `frontend/.env`. Never commit `.env` files to Git.

## Backend (`backend/.env`)
| Variable | Purpose | Example |
|---|---|---|
| `NODE_ENV` | Runtime mode | `development` / `production` |
| `PORT` | Express + Socket.IO port | `5001` |
| `DB_HOST` / `DB_PORT` | MySQL host & port | `127.0.0.1` / `3306` |
| `DB_NAME` / `DB_USER` / `DB_PASSWORD` | MySQL credentials | `quickbasket` / `root` / `***` |
| `DB_SSL` / `DB_SSL_CA` | TLS for managed MySQL | `false` (prod: `true`) |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | JWT signing secrets (256-bit) | random hex |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_CALLBACK_URL` | Google OAuth 2.0 | optional |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` | Razorpay gateway & webhook HMAC | optional (demo mode if placeholder) |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Cloudinary image uploads | optional |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `EMAIL_FROM` | Nodemailer SMTP | optional (logs safely if unset) |
| `FRONTEND_URL` | Comma-separated allowed CORS origins | `http://localhost:5173` |

## Frontend (`frontend/.env` / Vercel)
| Variable | Purpose | Example |
|---|---|---|
| `VITE_API_URL` | Backend REST base URL | `http://localhost:5001/api/v1` |
| `VITE_SOCKET_URL` | Socket.IO server URL | `http://localhost:5001` |
| `VITE_GOOGLE_MAPS_API_KEY` | Google Maps JS SDK key | optional (OSM/link fallback if unset) |
| `VITE_RAZORPAY_KEY_ID` | Public Razorpay Key ID | `rzp_test_...` |
