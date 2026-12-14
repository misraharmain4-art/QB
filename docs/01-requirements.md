# QuickBasket – Requirements Specification
Version 1.0 | Phase 1

---

## 1. Project Purpose

QuickBasket is a hyperlocal grocery marketplace that connects customers with
registered grocery stores within their city. It allows customers to discover
nearby stores, check real-time product availability, compare prices, place
orders for home delivery or self-pickup, and track those orders. It provides
dedicated dashboards for shopkeepers, delivery partners, and administrators.

Tagline: **"Your Neighbourhood Stores, Just a Click Away."**

---

## 2. Core User Roles

| Role             | Abbreviation | Description |
|------------------|--------------|-------------|
| Customer         | CU           | End-user who browses, orders, and reviews |
| Shopkeeper       | SK           | Grocery store owner managing inventory and orders |
| Delivery Partner | DP           | Platform or store-managed delivery agent |
| Administrator    | AD           | Platform operator with full oversight |

> Admin accounts are **never self-registered**. They are provisioned directly
> in the database or by an existing admin.

---

## 3. Functional Requirements

### 3.1 Authentication & Authorization

| ID     | Requirement |
|--------|-------------|
| AU-01  | Email + password registration for CU, SK, DP roles |
| AU-02  | Google OAuth sign-in for CU, SK, DP (role selection post-OAuth) |
| AU-03  | JWT-based session management with configurable expiry |
| AU-04  | Refresh-token rotation for persistent sessions |
| AU-05  | Bcrypt password hashing (cost factor ≥ 12) |
| AU-06  | Forgot-password via email OTP / time-limited reset link |
| AU-07  | Role-based route protection on both frontend and backend |
| AU-08  | Separate login page redirect per role |
| AU-09  | Account suspension by admin |
| AU-10  | Delivery partner account requires admin approval before first login |
| AU-11  | Shopkeeper store requires admin approval before appearing publicly |

### 3.2 Geographic Discovery

| ID     | Requirement |
|--------|-------------|
| GE-01  | Support multiple cities; each city individually activatable |
| GE-02  | Service areas (localities) linked to a city |
| GE-03  | Customer selects or auto-detects city on first use |
| GE-04  | GPS-based nearby store discovery using Haversine distance |
| GE-05  | Manual address / PIN-code entry fallback |
| GE-06  | Store filtered by selected city; cross-city browsing not supported initially |
| GE-07  | Distance from customer to store displayed on store cards |
| GE-08  | Admin can activate/deactivate cities |
| GE-09  | Admin approves stores per city |
| GE-10  | Customer precise GPS location never exposed to other users |

### 3.3 Store Discovery & Browsing

| ID     | Requirement |
|--------|-------------|
| ST-01  | Store cards show name, image, address, distance, rating, hours, delivery flag |
| ST-02  | Filter stores by distance, rating, open/closed, delivery available |
| ST-03  | Store detail page with full info, map marker, product listing |
| ST-04  | Operating hours checked; "Accepting orders" badge shown in real time |
| ST-05  | Product categories listed per store |
| ST-06  | Keyword and category search within a store |

### 3.4 Product Availability

| ID     | Requirement |
|--------|-------------|
| PA-01  | Each store maintains its own inventory per product |
| PA-02  | In-stock / out-of-stock / low-stock status derived from actual quantity |
| PA-03  | Product card shows clear availability message |
| PA-04  | Inventory reservation on checkout to prevent overselling |
| PA-05  | Stock decremented atomically via DB transaction on order confirmation |
| PA-06  | Stock restored on order cancellation |
| PA-07  | Customer cannot add more units than available stock to cart |

### 3.5 Cart & Checkout

| ID     | Requirement |
|--------|-------------|
| CA-01  | Cart scoped to one store per session (multi-store in future phases) |
| CA-02  | Add, remove, change quantity with real-time price update |
| CA-03  | Cart persisted in database (not only localStorage) |
| CA-04  | Price sourced from store_inventory; never from client |
| CA-05  | Checkout computes: subtotal, delivery fee, platform fee, discount, grand total |
| CA-06  | Backend re-validates all prices and quantities before order creation |

### 3.6 Fulfillment Options

| ID     | Requirement |
|--------|-------------|
| FU-01  | Option A: Home Delivery – QuickBasket delivery partner |
| FU-02  | Option B: Home Delivery – Shopkeeper-managed delivery |
| FU-03  | Option C: Self-Pickup |
| FU-04  | fulfillment_type and delivery_management_type stored on every order |
| FU-05  | Shopkeeper-managed delivery: shopkeeper updates all delivery status |
| FU-06  | QB-managed delivery: system assigns available delivery partner |
| FU-07  | Self-pickup: pickup code generated; shopkeeper confirms collection |

### 3.7 Order Management

| ID     | Requirement |
|--------|-------------|
| OR-01  | Order status FSM: PLACED → CONFIRMED → PREPARING → READY → ASSIGNED → PICKED_UP → OUT_FOR_DELIVERY → DELIVERED (or CANCELLED / REFUND_REQUESTED / REFUNDED) |
| OR-02  | Customer views live order status and history |
| OR-03  | Shopkeeper receives new order alert and can accept or reject |
| OR-04  | Shopkeeper updates preparation and ready status |
| OR-05  | Shopkeeper can mark self-pickup order as collected |
| OR-06  | Admin can view, cancel, and dispute any order |

### 3.8 Delivery Partner

| ID     | Requirement |
|--------|-------------|
| DP-01  | Partner sets online/offline availability |
| DP-02  | System assigns nearest available online partner to QB-managed orders |
| DP-03  | Partner can accept or reject assignment within timeout window |
| DP-04  | Partner updates: PICKED_UP → OUT_FOR_DELIVERY → DELIVERED |
| DP-05  | Live GPS location shared during active delivery via authenticated channel |
| DP-06  | Location sharing stops on delivery completion or cancellation |
| DP-07  | Location history not exposed to customers or unrelated parties |
| DP-08  | Earnings record created per completed delivery |

### 3.9 Payments

| ID     | Requirement |
|--------|-------------|
| PY-01  | Online payment via Razorpay (or Cashfree) with server-side order creation |
| PY-02  | Payment signature verified on backend before order confirmation |
| PY-03  | Webhook processing with idempotency key to prevent duplicate confirmation |
| PY-04  | Cash on Delivery supported with collection tracking |
| PY-05  | COD never auto-marked collected; shopkeeper/partner confirms |
| PY-06  | Refund initiated through gateway; status tracked in DB |
| PY-07  | Separate order_status and payment_status fields |
| PY-08  | No financial amount trusted from frontend |

### 3.10 Financial Management

| ID     | Requirement |
|--------|-------------|
| FI-01  | Configurable platform commission % (set by admin) |
| FI-02  | Configurable delivery partner payout per delivery |
| FI-03  | Financial ledger per beneficiary (platform, shopkeeper, delivery partner) |
| FI-04  | Immutable transaction records; corrections via reversal entries |
| FI-05  | Settlement records with status (pending / settled / disputed) |
| FI-06  | Admin can download financial reports (CSV / PDF) |
| FI-07  | All financial arithmetic on backend with decimal precision |

### 3.11 Ratings & Reviews

| ID     | Requirement |
|--------|-------------|
| RV-01  | Customers submit product reviews only after a completed purchase |
| RV-02  | One review per customer per order line item |
| RV-03  | Store reviews after completed order at that store |
| RV-04  | Average ratings calculated from actual DB records |
| RV-05  | Admin can moderate (hide/delete) reviews |
| RV-06  | Reviews include sub-ratings as defined in Section 12 of project spec |

### 3.12 Notifications

| ID     | Requirement |
|--------|-------------|
| NT-01  | In-app notifications for all role-specific events |
| NT-02  | Email notifications via configurable SMTP / transactional email service |
| NT-03  | Notifications table stores unread count and read state |
| NT-04  | Real-time delivery of notifications via Socket.IO where connection exists |

### 3.13 Admin Dashboard

| ID     | Requirement |
|--------|-------------|
| AD-01  | Aggregate KPIs: users, stores, orders, GMV, platform revenue |
| AD-02  | User management: view, suspend, delete, change roles |
| AD-03  | Store approval workflow |
| AD-04  | Delivery partner approval workflow |
| AD-05  | Order monitoring with filter and drill-down |
| AD-06  | Financial overview: commissions, settlements, pending payouts |
| AD-07  | Complaint management |
| AD-08  | City and service area configuration |
| AD-09  | Commission and fee configuration |

---

## 4. Non-Functional Requirements

| ID     | Requirement |
|--------|-------------|
| NF-01  | All API responses under 500 ms for typical reads on production hardware |
| NF-02  | Responsive UI: mobile (≥ 320 px), tablet (≥ 768 px), desktop (≥ 1280 px) |
| NF-03  | OWASP Top-10 mitigations: input validation, parameterised queries, XSS headers, rate limiting |
| NF-04  | Environment variables for all secrets; no secrets in source code |
| NF-05  | HTTPS enforced in production |
| NF-06  | Database connection pooling for serverless environments |
| NF-07  | Cloud object storage for all user-uploaded images (no local disk) |
| NF-08  | Audit log for every sensitive operation |
| NF-09  | Zero plain-text passwords anywhere in the system |

---

## 5. Out of Scope (Phase 1)

- Multi-store cart in a single checkout session
- Native mobile apps (iOS / Android)
- Advanced ML-based recommendations
- Subscription or loyalty programme
- Multi-language / multi-currency
- Automated payout disbursement (manual settlement for now)
