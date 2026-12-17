# QuickBasket – REST API & Socket.IO Documentation

Base URL: `http://localhost:5001/api/v1` (Health: `GET /health` & `GET /api/v1/health`)

## Authentication (`/auth`, `/users`)
- `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`
- `GET /auth/me`, `GET /auth/google`, `GET /auth/google/callback`
- `POST /auth/forgot-password`, `POST /auth/reset-password`
- `GET /users/profile`, `PUT /users/profile`
- `GET /users/wishlist`, `POST /users/wishlist`, `DELETE /users/wishlist/:productId`
- `GET /users/notifications`, `PUT /users/notifications/prefs`
- `GET /users/complaints`, `POST /users/complaints`

## Discovery, Stores & Freshness Passport (`/stores`, `/products`, `/categories`, `/location`)
- `GET /stores?lat=&lng=&sort=distance|rating|name&q=&category=&delivery_enabled=`
- `GET /stores/:id`, `GET /stores/:id/products`
- `GET /products`, `GET /products/deals/neighborhood` (Zero-Waste near-expiry deals + fresh arrivals)
- `GET /products/:id?store=&lat=&lng=` (returns `product`, `inventory`, `freshness_passport`, `return_policy`, `stores`)
- `GET /categories`, `GET /location/reverse?lat=&lng=`, `GET /location/search?q=`

## Cart, Orders, Coupons & Payments (`/cart`, `/orders`, `/payments`)
- `GET /cart`, `POST /cart/items`, `PUT /cart/items/:id`, `DELETE /cart/items/:id`, `DELETE /cart`
- `POST /orders/validate-coupon`, `GET /orders/smart/suggestions`, `POST /orders/:id/reorder`
- `POST /orders`, `GET /orders`, `GET /orders/:id`, `POST /orders/:id/cancel`
- `POST /payments/create-order`, `POST /payments/verify`, `POST /payments/webhook`, `POST /payments/refund`

## Returns & Exchanges (`/returns`)
- `GET /returns/policies`
- `GET /returns/my`, `POST /returns`, `PATCH /returns/:id/cancel`
- `GET /returns/shopkeeper`, `PATCH /returns/shopkeeper/:id/decision`
- `GET /returns/delivery`, `PATCH /returns/delivery/:id/status`
- `GET /returns/admin`, `PATCH /returns/admin/:id/resolve`, `POST /returns/admin/policies`

## Shopkeeper, Expiry & Delivery (`/shopkeeper`, `/expiry`, `/delivery`)
- `GET /shopkeeper/store`, `GET /shopkeeper/dashboard/summary`, `POST /shopkeeper/products`
- `GET /shopkeeper/orders`, `PATCH /shopkeeper/orders/:orderId/accept|reject|status|collected`
- `GET /expiry/shopkeeper/overview|batches|assistant`, `POST /expiry/shopkeeper/batches`, `POST /expiry/shopkeeper/batches/:id/discount`, `PATCH /expiry/shopkeeper/batches/:id/dispose`
- `GET /delivery/assignments`, `PATCH /delivery/assignments/:id/accept|reject|pickup|deliver`, `POST /delivery/location`, `POST /delivery/assignments/:id/proof`

## Rewards, Family Planner & Admin (`/rewards`, `/household`, `/admin`)
- `GET /rewards/me`, `POST /rewards/redeem`
- `GET /household`, `POST /household/groups`, `POST /household/join`, `POST /household/lists/:listId/items`, `PATCH /household/items/:itemId`, `DELETE /household/items/:itemId`, `POST /household/lists/:listId/to-cart`
- `GET /admin/dashboard/kpis?range=all|today|7d|30d`
- `GET /admin/users`, `PATCH /admin/users/:id/activate|suspend`
- `GET /admin/stores`, `PATCH /admin/stores/:id/approve|reject|suspend`
- `GET /admin/products`, `POST /admin/products`, `PATCH /admin/products/:id`, `DELETE /admin/products/:id`
- `GET /admin/categories`, `POST /admin/categories`, `PATCH /admin/categories/:id`, `DELETE /admin/categories/:id`
- `GET /admin/orders`, `PATCH /admin/orders/:id/cancel`
- `GET /admin/deliveries`, `GET /admin/delivery-agents`, `POST /admin/deliveries/assign`, `POST /admin/deliveries/smart-assign`
- `GET /expiry/admin/overview|batches|alerts|report`, `POST /expiry/admin/check`
- `GET /admin/coupons`, `POST /admin/coupons`, `PATCH /admin/coupons/:id`, `DELETE /admin/coupons/:id`
- `GET /admin/reviews`, `PATCH /admin/reviews/:id`, `GET /admin/notifications`, `POST /admin/notifications`, `GET /admin/support-tickets`, `PATCH /admin/support-tickets/:id`, `GET /admin/audit-logs`, `GET /admin/config`, `PUT /admin/config`

## Socket.IO Events
- Room join/leave: `join_order`, `leave_order` (authorized for customer, store owner, assigned delivery partner, or admin)
- Server emits to `order:${orderId}`: `order_status`, `delivery:assigned`, `delivery:statusUpdated`, `delivery:locationUpdated`, `delivery:location:${assignmentId}`
