# QuickBasket – System Architecture
Version 1.0 | Phase 1

---

## 1. Architecture Style

QuickBasket uses a **three-tier architecture**:

```
┌──────────────────────────────────────────────────────────────────┐
│                         CLIENT TIER                              │
│  React SPA (Vite)  ·  Tailwind CSS  ·  React Router v6         │
│  Hosted on Vercel (static CDN)                                   │
└──────────────────────┬───────────────────────────────────────────┘
                       │  HTTPS REST + Socket.IO (WSS)
┌──────────────────────▼───────────────────────────────────────────┐
│                       APPLICATION TIER                           │
│  Node.js 20 + Express.js                                        │
│  JWT Auth Middleware  ·  Role RBAC  ·  Multer → Cloudinary      │
│  Razorpay SDK  ·  Socket.IO server  ·  Nodemailer               │
│  Hosted on Railway / Render (persistent Node server)            │
└──────────────────────┬───────────────────────────────────────────┘
                       │  mysql2 (connection pool)
┌──────────────────────▼───────────────────────────────────────────┐
│                        DATA TIER                                 │
│  PlanetScale / Aiven / Railway MySQL 8                          │
│  Managed MySQL with TLS  ·  Automated backups                   │
└──────────────────────────────────────────────────────────────────┘
```

> **Why not Vercel Functions for the backend?**
> Vercel serverless functions are stateless and cold-started. Socket.IO
> requires a persistent TCP connection for real-time delivery tracking. The
> Express API is therefore deployed on a persistent Node host (Railway or
> Render free/pro tier). Vercel hosts only the React frontend.

---

## 2. Component Map

```
QuickBasket System
│
├── Frontend (React SPA)
│   ├── Public pages        – Home, Store listing, Product detail
│   ├── Auth pages          – Login, Register, OAuth callback, Reset password
│   ├── Customer portal     – Cart, Checkout, Orders, Tracking, Reviews
│   ├── Shopkeeper portal   – Store setup, Inventory, Order management, Earnings
│   ├── Delivery portal     – Availability, Assigned orders, Tracking, Earnings
│   └── Admin portal        – Dashboard, Users, Stores, Orders, Finance, Config
│
├── Backend (Express API)
│   ├── Auth service        – Register, login, OAuth, JWT issue/refresh, reset
│   ├── User service        – Profile CRUD, role-specific profile management
│   ├── City/Area service   – City listing, service area management
│   ├── Store service       – Store CRUD, approval, GPS lookup, hours
│   ├── Product service     – Product CRUD, category management
│   ├── Inventory service   – Stock CRUD, reservation, adjustment
│   ├── Cart service        – Cart item CRUD, price validation
│   ├── Order service       – Order placement, FSM transitions, cancellation
│   ├── Fulfillment service – Delivery assignment, pickup flow
│   ├── Payment service     – Razorpay order creation, signature verify, webhook
│   ├── Financial service   – Ledger entries, settlement calculation, reports
│   ├── Review service      – Submit, moderate, aggregate ratings
│   ├── Notification service– Create, deliver, mark-read notifications
│   ├── Location service    – GPS update ingestion, distance calculation
│   └── Admin service       – KPI aggregation, user/store/order admin ops
│
├── Real-time layer (Socket.IO)
│   ├── Namespaces: /tracking, /notifications
│   ├── Rooms: order:<id>, user:<id>
│   └── Auth: JWT handshake before room join
│
└── External Services
    ├── Google OAuth 2.0    – Sign-in
    ├── Google Maps JS API  – Map display, place autocomplete
    ├── Google Maps Distance Matrix API – Distance calculation
    ├── Razorpay            – Payment gateway
    ├── Cloudinary          – Image storage and CDN
    └── SMTP / SendGrid     – Transactional email
```

---

## 3. API Design Principles

- RESTful with resource-oriented URLs (`/api/v1/stores/:id/products`)
- JSON request and response bodies
- HTTP status codes used semantically (200, 201, 400, 401, 403, 404, 409, 422, 500)
- Versioned base path `/api/v1`
- Pagination via `?page=&limit=` query parameters
- Filtering via query parameters (`?city_id=&status=&category=`)
- All money values carried as strings or integers in minor currency units (paise) in transit to avoid floating-point drift; stored as DECIMAL(12,2) in DB

---

## 4. Authentication Flow

```
Registration
  ├── Email/password → POST /api/v1/auth/register
  │     Body: { name, email, password, role }
  │     Role accepted: customer | shopkeeper | delivery_partner
  │     Admin role rejected with 403
  │     → bcrypt hash stored → JWT (access 15 min) + refresh (7 d) returned
  │
  └── Google OAuth → GET /api/v1/auth/google?role=customer
        → Google consent screen
        → GET /api/v1/auth/google/callback
        → Upsert user record → JWT + refresh returned
        → Frontend redirected to role dashboard

Login
  POST /api/v1/auth/login → validate credentials → issue tokens
  POST /api/v1/auth/refresh → validate refresh token → issue new access token
  POST /api/v1/auth/logout → invalidate refresh token

Password Reset
  POST /api/v1/auth/forgot-password → generate OTP → email sent
  POST /api/v1/auth/reset-password  → validate OTP + new password → update hash
```

---

## 5. Order State Machine

```
PLACED
  │
  ├─[Shopkeeper accepts]──► CONFIRMED
  │                              │
  │                     [Shopkeeper starts prep]
  │                              │
  │                           PREPARING
  │                              │
  │                     [Shopkeeper marks ready]
  │                              │
  │                           READY
  │                           /    \
  │               [QB delivery]    [Self-pickup or SK delivery]
  │                  /                        \
  │          ASSIGNED (DP)             COLLECTED / DELIVERED
  │             │
  │        [DP picks up]
  │             │
  │          PICKED_UP
  │             │
  │        [DP departs]
  │             │
  │        OUT_FOR_DELIVERY
  │             │
  │        [DP delivers]
  │             │
  │          DELIVERED
  │
  └─[Any cancellable stage]──► CANCELLED
                                    │
                           [Paid online?]──► REFUND_REQUESTED ──► REFUNDED
```

---

## 6. Payment Flow

```
Customer hits "Place Order"
  │
  ├─ [Online payment selected]
  │      Frontend calls POST /api/v1/payments/create-order
  │      Backend creates Razorpay order → returns { razorpay_order_id, amount, currency }
  │      Frontend opens Razorpay checkout modal
  │      Customer pays → Razorpay fires POST /api/v1/payments/webhook (signed)
  │      Backend verifies HMAC signature → marks payment PAID → triggers order CONFIRMED
  │
  └─ [COD selected]
         Order placed with payment_status = PENDING_COD
         Shopkeeper/delivery partner collects cash
         Manual confirmation → payment_status = COLLECTED
         Admin reconciles
```

---

## 7. Real-Time Architecture

```
Socket.IO server (same Node process, path /socket.io)

Namespace: /tracking
  Room: order:<order_id>
    - Delivery partner emits location_update { lat, lng, timestamp }
    - Customer and shopkeeper subscribed to same room receive update
    - Emission stops when order reaches DELIVERED or CANCELLED

Namespace: /notifications
  Room: user:<user_id>
    - Backend emits notification events when records inserted into DB
    - Client increments unread badge and appends to notification list
```

---

## 8. Image Storage Strategy

No images stored on disk. All uploads go to **Cloudinary**:

```
Client selects image
  → Frontend sends multipart/form-data to backend endpoint
  → Backend middleware (Multer, memory storage)
  → Multer passes buffer to Cloudinary SDK upload
  → Cloudinary returns secure_url
  → secure_url stored in DB column (store_images, product_images)
  → Frontend loads image directly from Cloudinary CDN
```

---

## 9. Deployment Architecture

```
GitHub repository
  │
  ├── /frontend  ──► Vercel Project
  │                    Build: vite build
  │                    Output: dist/
  │                    Env:  VITE_API_URL, VITE_GOOGLE_MAPS_KEY, VITE_RAZORPAY_KEY
  │
  └── /backend   ──► Railway / Render Service
                       Start: node backend/server.js
                       Env:   DB_*, JWT_*, GOOGLE_*, RAZORPAY_*, CLOUDINARY_*, SMTP_*
                       Ports: 5000 (HTTP + WS upgrade)

Database: PlanetScale (MySQL-compatible, serverless connection with @planetscale/database)
         or Aiven MySQL / Railway MySQL (standard mysql2 pool)

CDN: Cloudinary (images)
```

---

## 10. Security Controls

| Control | Implementation |
|---------|---------------|
| Password hashing | bcrypt, cost 12 |
| Token signing | RS256 JWT or HS256 with 256-bit secret |
| SQL injection | Parameterised queries via mysql2 |
| XSS | helmet.js headers + React auto-escaping |
| CSRF | SameSite=Strict cookie for refresh token; CSRF token for state-changing forms |
| Rate limiting | express-rate-limit: 100 req/15 min per IP on auth routes |
| Input validation | Joi / Zod schemas on every controller |
| RBAC | Middleware checks req.user.role before each protected route |
| Payment integrity | Server-side Razorpay HMAC signature verification |
| Webhook replay | Idempotency key (razorpay_payment_id) checked before processing |
| Audit log | Every sensitive mutation recorded in audit_logs table |
| Secrets | dotenv + never committed; .env.example lists all keys without values |
