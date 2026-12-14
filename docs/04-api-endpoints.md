# QuickBasket – REST API Endpoint Documentation
Version 1.0 | Phase 1
Base path: `/api/v1`
Auth header: `Authorization: Bearer <access_token>`

Legend  🔓 Public  🔑 Authenticated  👤 Customer  🏪 Shopkeeper  🚴 Delivery Partner  🛡️ Admin

---

## 1. Authentication  `/auth`

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| POST | /auth/register | 🔓 | Register with email + password (role: customer\|shopkeeper\|delivery_partner) |
| POST | /auth/login | 🔓 | Email + password login → access + refresh tokens |
| POST | /auth/refresh | 🔓 | Exchange refresh token for new access token |
| POST | /auth/logout | 🔑 | Revoke refresh token |
| GET  | /auth/google?role= | 🔓 | Initiate Google OAuth flow |
| GET  | /auth/google/callback | 🔓 | Google OAuth callback (handled server-side) |
| POST | /auth/forgot-password | 🔓 | Send password reset OTP to email |
| POST | /auth/reset-password | 🔓 | Reset password with OTP + new password |
| GET  | /auth/me | 🔑 | Return currently authenticated user |

---

## 2. Cities & Service Areas  `/cities`

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET  | /cities | 🔓 | List all active cities |
| GET  | /cities/:id/areas | 🔓 | List service areas in a city |
| POST | /cities | 🛡️ | Create a city |
| PATCH | /cities/:id | 🛡️ | Update city status or details |
| POST | /cities/:id/areas | 🛡️ | Add service area to a city |
| PATCH | /cities/:id/areas/:areaId | 🛡️ | Update service area |

---

## 3. Stores  `/stores`

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET  | /stores | 🔓 | List approved stores. Query: `city_id`, `lat`, `lng`, `radius_km`, `category`, `page`, `limit` |
| GET  | /stores/:id | 🔓 | Get store detail + operating hours + delivery info |
| GET  | /stores/nearby | 🔓 | Stores within radius of lat/lng (Haversine). Query: `lat`, `lng`, `radius_km`, `city_id` |
| POST | /stores | 🏪 | Shopkeeper registers a new store |
| PUT  | /stores/:id | 🏪 | Update own store details |
| PATCH | /stores/:id/hours | 🏪 | Update operating hours |
| PATCH | /stores/:id/status | 🏪 | Toggle delivery_enabled / pickup_enabled |
| POST | /stores/:id/images | 🏪 | Upload store images (multipart) |
| DELETE | /stores/:id/images/:imageId | 🏪 | Remove a store image |
| GET  | /admin/stores | 🛡️ | List all stores (any status) |
| PATCH | /admin/stores/:id/approve | 🛡️ | Approve or reject a store |
| PATCH | /admin/stores/:id/suspend | 🛡️ | Suspend a store |

---

## 4. Categories  `/categories`

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET  | /categories | 🔓 | List all active categories |
| POST | /categories | 🛡️ | Create category |
| PUT  | /categories/:id | 🛡️ | Update category |
| PATCH | /categories/:id | 🛡️ | Toggle active status |

---

## 5. Products  `/products`

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET  | /products | 🔓 | Search products (global catalogue). Query: `q`, `category_id` |
| GET  | /products/:id | 🔓 | Product detail including stores that carry it |
| GET  | /stores/:storeId/products | 🔓 | All listed products at a store with store-specific price & stock |
| GET  | /stores/:storeId/products/:inventoryId | 🔓 | Single inventory item detail |
| POST | /stores/:storeId/inventory | 🏪 | Add product to store inventory |
| PUT  | /stores/:storeId/inventory/:inventoryId | 🏪 | Update price, quantity, listing status |
| DELETE | /stores/:storeId/inventory/:inventoryId | 🏪 | Remove product from listing |
| GET  | /stores/:storeId/inventory/low-stock | 🏪 | Products at or below low-stock threshold |
| POST | /admin/products | 🛡️ | Add product to global catalogue |
| PUT  | /admin/products/:id | 🛡️ | Edit global product record |

---

## 6. Cart  `/cart`

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET  | /cart | 👤 | Get current cart (server-side, store-scoped) |
| POST | /cart/items | 👤 | Add item. Body: `{ inventory_id, quantity }` |
| PUT  | /cart/items/:itemId | 👤 | Update quantity |
| DELETE | /cart/items/:itemId | 👤 | Remove item |
| DELETE | /cart | 👤 | Clear entire cart |
| POST | /cart/validate | 👤 | Re-validate prices and stock before checkout |

---

## 7. Orders  `/orders`

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| POST | /orders | 👤 | Place order. Body: `{ cart_id, fulfillment_type, delivery_management_type, delivery_address_id?, notes? }` |
| GET  | /orders | 👤 | Customer order history. Query: `status`, `page`, `limit` |
| GET  | /orders/:id | 👤 | Customer order detail |
| POST | /orders/:id/cancel | 👤 | Customer cancels an order (if cancellable) |
| GET  | /shopkeeper/orders | 🏪 | Orders for own stores. Query: `status`, `date` |
| GET  | /shopkeeper/orders/:id | 🏪 | Order detail for shopkeeper |
| PATCH | /shopkeeper/orders/:id/accept | 🏪 | Accept order |
| PATCH | /shopkeeper/orders/:id/reject | 🏪 | Reject order with reason |
| PATCH | /shopkeeper/orders/:id/status | 🏪 | Update order status (preparing / ready) |
| PATCH | /shopkeeper/orders/:id/collected | 🏪 | Confirm self-pickup collection |
| GET  | /admin/orders | 🛡️ | All orders. Query: `status`, `store_id`, `city_id`, `date_from`, `date_to` |
| PATCH | /admin/orders/:id/cancel | 🛡️ | Admin cancels an order |

---

## 8. Delivery Assignments  `/delivery`

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET  | /delivery/assignments | 🚴 | Partner's assigned deliveries |
| PATCH | /delivery/assignments/:id/accept | 🚴 | Accept delivery assignment |
| PATCH | /delivery/assignments/:id/reject | 🚴 | Reject delivery assignment |
| PATCH | /delivery/assignments/:id/pickup | 🚴 | Mark order picked up from store |
| PATCH | /delivery/assignments/:id/deliver | 🚴 | Mark order delivered to customer |
| PATCH | /delivery/availability | 🚴 | Toggle online/offline status |
| POST | /delivery/location | 🚴 | Push live GPS coordinate (authenticated) |
| GET  | /delivery/earnings | 🚴 | Partner earnings summary |
| GET  | /delivery/history | 🚴 | Completed deliveries |
| GET  | /admin/delivery/partners | 🛡️ | All delivery partners |
| PATCH | /admin/delivery/partners/:id/approve | 🛡️ | Approve / suspend partner |

---

## 9. Payments  `/payments`

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| POST | /payments/create-order | 👤 | Create Razorpay order. Body: `{ order_id }` → returns `razorpay_order_id` |
| POST | /payments/verify | 👤 | Verify payment signature after gateway success |
| POST | /payments/webhook | 🔓 | Razorpay signed webhook endpoint |
| GET  | /payments/:orderId | 👤🏪🛡️ | Payment status for an order |
| GET  | /admin/payments | 🛡️ | All transactions. Query: `status`, `method`, `date_from`, `date_to` |

---

## 10. Financial  `/finance`

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET  | /shopkeeper/finance/summary | 🏪 | Earnings, commission, pending settlement |
| GET  | /shopkeeper/finance/transactions | 🏪 | Detailed ledger |
| GET  | /delivery/finance/summary | 🚴 | Delivery earnings summary |
| GET  | /admin/finance/summary | 🛡️ | Platform-wide financial KPIs |
| GET  | /admin/finance/transactions | 🛡️ | All financial transactions |
| GET  | /admin/finance/settlements | 🛡️ | Pending and completed settlements |
| POST | /admin/finance/settlements/:id/mark-settled | 🛡️ | Mark settlement completed |
| GET  | /admin/finance/report | 🛡️ | Downloadable report. Query: `format=csv\|pdf`, `date_from`, `date_to` |
| GET  | /admin/config | 🛡️ | Read platform config (commissions, fees) |
| PUT  | /admin/config | 🛡️ | Update platform config values |

---

## 11. Reviews  `/reviews`

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| POST | /reviews/product | 👤 | Submit product review. Body: `{ order_item_id, rating, ... }` |
| POST | /reviews/store | 👤 | Submit store review. Body: `{ order_id, overall_rating, ... }` |
| GET  | /reviews/product/:productId | 🔓 | Product reviews with pagination |
| GET  | /reviews/store/:storeId | 🔓 | Store reviews with pagination |
| GET  | /admin/reviews | 🛡️ | All reviews. Query: `status`, `type` |
| PATCH | /admin/reviews/:id/hide | 🛡️ | Hide a review |
| DELETE | /admin/reviews/:id | 🛡️ | Delete a review |

---

## 12. Notifications  `/notifications`

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET  | /notifications | 🔑 | Paginated notification list for current user |
| PATCH | /notifications/:id/read | 🔑 | Mark single notification as read |
| PATCH | /notifications/read-all | 🔑 | Mark all as read |
| DELETE | /notifications/:id | 🔑 | Delete notification |

---

## 13. Users & Profiles  `/users`

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET  | /users/profile | 🔑 | Get own profile |
| PUT  | /users/profile | 🔑 | Update own profile |
| GET  | /users/addresses | 👤 | List saved addresses |
| POST | /users/addresses | 👤 | Add new address |
| PUT  | /users/addresses/:id | 👤 | Update address |
| DELETE | /users/addresses/:id | 👤 | Remove address |
| GET  | /admin/users | 🛡️ | All users. Query: `role`, `status`, `q` |
| PATCH | /admin/users/:id/suspend | 🛡️ | Suspend user |
| PATCH | /admin/users/:id/activate | 🛡️ | Reactivate user |

---

## 14. Admin Dashboard  `/admin/dashboard`

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET  | /admin/dashboard/kpis | 🛡️ | Aggregate KPIs (users, orders, GMV, revenue) |
| GET  | /admin/dashboard/orders-chart | 🛡️ | Order count by date for chart. Query: `days=30` |
| GET  | /admin/dashboard/revenue-chart | 🛡️ | Revenue by date |
| GET  | /admin/complaints | 🛡️ | All complaints |
| PATCH | /admin/complaints/:id | 🛡️ | Update complaint status and resolution note |

---

## Standard Response Format

```json
{
  "success": true,
  "data": { ... },
  "message": "Human-readable message",
  "pagination": { "page": 1, "limit": 20, "total": 150, "pages": 8 }
}
```

Error response:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "price must be a positive number",
    "details": [ ... ]
  }
}
```

## HTTP Status Code Reference

| Code | Meaning |
|------|---------|
| 200  | Success (read/update) |
| 201  | Created |
| 400  | Bad request / validation error |
| 401  | Not authenticated |
| 403  | Authenticated but not authorised |
| 404  | Resource not found |
| 409  | Conflict (duplicate, stock exceeded) |
| 422  | Business rule violation |
| 429  | Rate limit exceeded |
| 500  | Internal server error |
