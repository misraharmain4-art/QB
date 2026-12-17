# QuickBasket – Testing Guide

## 1. Backend Automated Suite (Jest + Supertest)
```powershell
cd backend
npm test
```
Covers API health, auth validation, RBAC 401 guards (`/cart`, `/admin/dashboard/kpis`, `/upload/image`, `/orders/validate-coupon`, `/expiry/admin/overview`, `/delivery/assignments`, `/rewards/me`, `/household`), malformed webhook rejection (`400`), return policies, neighborhood deals, and `ExpiryService.classifyDaysLeft` classification (**17/17 tests passing**).

## 2. Frontend Lint & Production Build
```powershell
cd frontend
npm run lint
npm run build
```

## 3. Database Connection & Schema Sync Verification
```powershell
cd backend
npm run test-mysql
node sync-db.js
```

## 4. End-to-End Verification Checklist
1. **Customer:** Register/login (`priya@quickbasket.in`), browse `/deals`, inspect product **Freshness Passport** & category return policy, add to cart, apply coupon `FRESH10`, complete checkout, track order live, submit **Return/Exchange** on delivered order, manage `/planner` & `/rewards`.
2. **Shopkeeper:** Login (`ravi@quickbasket.in`), review `/shopkeeper/assistant`, approve Zero-Waste near-expiry discount, add/manage batches in `/shopkeeper/expiry`, progress orders, inspect/approve returns in `/shopkeeper/returns`.
3. **Delivery Partner:** Login (`delivery1@quickbasket.in`), toggle online, accept delivery, update GPS + OTP delivery proof, accept & hand over return pickups in `/delivery/returns`.
4. **Admin:** Login (`admin@quickbasket.in`), inspect KPIs & 14-day revenue chart, manage users/stores/products/categories/coupons, smart-assign deliveries in `/admin/deliveries`, resolve returns/refunds/exchanges in `/admin/returns`, export expiry CSV in `/admin/expiry`.
