# QuickBasket – Role-Permission Matrix
Version 1.0 | Phase 1

✅ Allowed  ❌ Denied  🔑 Own-data only  ⚙️ Config-dependent

---

## Authentication & Account

| Action | Customer | Shopkeeper | Delivery Partner | Admin |
|--------|----------|------------|-----------------|-------|
| Register (email/google) | ✅ | ✅ | ✅ | ❌ (provisioned) |
| Login | ✅ | ✅ | ✅ | ✅ |
| Reset own password | ✅ | ✅ | ✅ | ✅ |
| View own profile | ✅ | ✅ | ✅ | ✅ |
| Edit own profile | ✅ | ✅ | ✅ | ✅ |
| View any user profile | ❌ | ❌ | ❌ | ✅ |
| Suspend / activate user | ❌ | ❌ | ❌ | ✅ |
| Delete user | ❌ | ❌ | ❌ | ✅ |

---

## Geography (Cities & Areas)

| Action | Customer | Shopkeeper | Delivery Partner | Admin |
|--------|----------|------------|-----------------|-------|
| View active cities | ✅ | ✅ | ✅ | ✅ |
| View service areas | ✅ | ✅ | ✅ | ✅ |
| Create / edit city | ❌ | ❌ | ❌ | ✅ |
| Activate / deactivate city | ❌ | ❌ | ❌ | ✅ |
| Create / edit service area | ❌ | ❌ | ❌ | ✅ |

---

## Stores

| Action | Customer | Shopkeeper | Delivery Partner | Admin |
|--------|----------|------------|-----------------|-------|
| Browse approved stores | ✅ | ✅ | ✅ | ✅ |
| View store detail | ✅ | ✅ | ✅ | ✅ |
| Register new store | ❌ | ✅ | ❌ | ✅ |
| Edit own store | ❌ | 🔑 | ❌ | ✅ |
| Edit another store | ❌ | ❌ | ❌ | ✅ |
| View all stores (admin view) | ❌ | ❌ | ❌ | ✅ |
| Approve / reject store | ❌ | ❌ | ❌ | ✅ |
| Suspend store | ❌ | ❌ | ❌ | ✅ |
| Upload store images | ❌ | 🔑 | ❌ | ✅ |

---

## Products & Inventory

| Action | Customer | Shopkeeper | Delivery Partner | Admin |
|--------|----------|------------|-----------------|-------|
| Browse products / catalogue | ✅ | ✅ | ✅ | ✅ |
| View product detail | ✅ | ✅ | ✅ | ✅ |
| View store inventory (prices) | ✅ | ✅ | ✅ | ✅ |
| Add product to global catalogue | ❌ | ❌ | ❌ | ✅ |
| Edit global product record | ❌ | ❌ | ❌ | ✅ |
| Add product to own store | ❌ | 🔑 | ❌ | ✅ |
| Update own store inventory | ❌ | 🔑 | ❌ | ✅ |
| Update other store inventory | ❌ | ❌ | ❌ | ✅ |

---

## Cart

| Action | Customer | Shopkeeper | Delivery Partner | Admin |
|--------|----------|------------|-----------------|-------|
| View own cart | ✅ | ❌ | ❌ | ❌ |
| Add / update / remove items | ✅ | ❌ | ❌ | ❌ |
| Clear cart | ✅ | ❌ | ❌ | ❌ |
| View another customer's cart | ❌ | ❌ | ❌ | ✅ |

---

## Orders

| Action | Customer | Shopkeeper | Delivery Partner | Admin |
|--------|----------|------------|-----------------|-------|
| Place order | ✅ | ❌ | ❌ | ❌ |
| View own orders | ✅ | ❌ | ❌ | ❌ |
| Cancel own order (before confirmed) | ✅ | ❌ | ❌ | ✅ |
| View orders for own store | ❌ | 🔑 | ❌ | ✅ |
| Accept / reject order | ❌ | 🔑 | ❌ | ❌ |
| Update order preparation status | ❌ | 🔑 | ❌ | ✅ |
| Confirm self-pickup collection | ❌ | 🔑 | ❌ | ✅ |
| View all orders | ❌ | ❌ | ❌ | ✅ |
| Cancel any order | ❌ | ❌ | ❌ | ✅ |

---

## Delivery

| Action | Customer | Shopkeeper | Delivery Partner | Admin |
|--------|----------|------------|-----------------|-------|
| See assigned deliveries | ❌ | ❌ | 🔑 | ✅ |
| Accept / reject assignment | ❌ | ❌ | 🔑 | ❌ |
| Update delivery status (pickup/deliver) | ❌ | ❌ | 🔑 | ❌ |
| Toggle online / offline | ❌ | ❌ | 🔑 | ❌ |
| Push GPS location update | ❌ | ❌ | 🔑 | ❌ |
| View delivery partner live location | ✅ (own order) | 🔑 (own order) | ❌ | ✅ |
| View all delivery partners | ❌ | ❌ | ❌ | ✅ |
| Approve / suspend delivery partner | ❌ | ❌ | ❌ | ✅ |
| View partner earnings | ❌ | ❌ | 🔑 | ✅ |

---

## Payments

| Action | Customer | Shopkeeper | Delivery Partner | Admin |
|--------|----------|------------|-----------------|-------|
| Initiate payment for own order | ✅ | ❌ | ❌ | ❌ |
| View own payment status | ✅ | ❌ | ❌ | ✅ |
| View store payment summary | ❌ | 🔑 | ❌ | ✅ |
| View all payments | ❌ | ❌ | ❌ | ✅ |
| Initiate refund | ❌ | ❌ | ❌ | ✅ |
| Mark COD collected | ❌ | 🔑 (store orders) | 🔑 (assigned) | ✅ |

---

## Financial Ledger & Settlements

| Action | Customer | Shopkeeper | Delivery Partner | Admin |
|--------|----------|------------|-----------------|-------|
| View own earnings summary | ❌ | 🔑 | 🔑 | ✅ |
| View own transaction ledger | ❌ | 🔑 | 🔑 | ✅ |
| View all transactions | ❌ | ❌ | ❌ | ✅ |
| View settlements | ❌ | 🔑 | 🔑 | ✅ |
| Mark settlement completed | ❌ | ❌ | ❌ | ✅ |
| Download financial report | ❌ | 🔑 (own) | 🔑 (own) | ✅ |
| Configure commission rates | ❌ | ❌ | ❌ | ✅ |

---

## Reviews

| Action | Customer | Shopkeeper | Delivery Partner | Admin |
|--------|----------|------------|-----------------|-------|
| Submit product review (after purchase) | ✅ | ❌ | ❌ | ❌ |
| Submit store review (after purchase) | ✅ | ❌ | ❌ | ❌ |
| View product reviews | ✅ | ✅ | ✅ | ✅ |
| View store reviews | ✅ | ✅ | ✅ | ✅ |
| Hide / delete any review | ❌ | ❌ | ❌ | ✅ |
| Report a review | ✅ | ✅ | ✅ | ✅ |

---

## Notifications

| Action | Customer | Shopkeeper | Delivery Partner | Admin |
|--------|----------|------------|-----------------|-------|
| View own notifications | ✅ | ✅ | ✅ | ✅ |
| Mark own notifications read | ✅ | ✅ | ✅ | ✅ |
| Delete own notifications | ✅ | ✅ | ✅ | ✅ |
| Send notification to any user | ❌ | ❌ | ❌ | ✅ |

---

## Admin Dashboard

| Action | Customer | Shopkeeper | Delivery Partner | Admin |
|--------|----------|------------|-----------------|-------|
| View KPI dashboard | ❌ | ❌ | ❌ | ✅ |
| View platform-wide analytics | ❌ | ❌ | ❌ | ✅ |
| Manage platform config | ❌ | ❌ | ❌ | ✅ |
| Handle complaints | ❌ | ❌ | ❌ | ✅ |

---

## Security Rules (enforced on backend regardless of frontend)

1. All `store_id` ownership checks done via `stores.owner_user_id = req.user.user_id`.
2. All `order_id` checks done via `orders.customer_id = req.user.user_id` (customer) or `orders.store_id IN (shopkeeper's stores)`.
3. Delivery partner can only push GPS coordinates while `delivery_assignments.assignment_status IN ('accepted','picked_up')`.
4. Product prices and quantities are always read from the database, never from the request body.
5. Commission calculation runs only in the financial service on the backend.
6. Admin role cannot be selected during registration or OAuth. The only way to get admin is a direct database insert or another admin granting it.
