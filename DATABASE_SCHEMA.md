# QuickBasket – Database Schema Reference

QuickBasket uses **MySQL 8 (InnoDB, `utf8mb4_unicode_ci`)** with **48 synced tables** defined across `database/schema.sql` and `backend/sync-db.js`.

## Core Domains & Tables

### 1. Users, Auth & Geography
- `cities`, `service_areas`, `addresses`
- `users`, `refresh_tokens`, `password_reset_tokens`
- `customer_profiles`, `shopkeeper_profiles`, `delivery_partner_profiles`

### 2. Stores, Catalog & Inventory
- `stores`, `store_images`, `categories`
- `products` (includes `sku`, `cloudinary_public_id`, `approval_status`, `discount_price`, `ingredients`, `storage_instructions`)
- `store_inventory` (store-specific pricing, stock quantity, `availability_status`, `is_listed`)
- `wishlists` (customer saved products)

### 3. Batch Expiry, Freshness Passport & FEFO
- `inventory_batches` (`batch_number`, `mfg_date`, `expiry_date`, `purchase_price`, `selling_price`, `received_qty`, `available_qty`, `reserved_qty`, `damaged_qty`, `wastage_qty`, `near_expiry_discount_pct`, `discount_approved`, `last_verified_at`, `status`)
- `expiry_alerts` (deduplicated via `uq_batch_threshold (batch_id, threshold_days)`)
- `order_batch_allocations` (records FEFO batch reservations per order and `released` state on cancellation)

### 4. Cart, Orders, Payments & Delivery
- `carts`, `cart_items`
- `orders`, `order_items`, `order_status_history`
- `payments`, `financial_transactions`, `commissions`, `settlements`, `refunds`
- `delivery_assignments`, `location_updates`, `delivery_proof` (`otp_code`, `latitude`, `longitude`)

### 5. Return & Exchange Management
- `return_policies` (category-wise `return_window_hours`, `exchange_allowed`, `refund_allowed`, `requires_photo`, `food_safety_quarantine`)
- `return_requests`, `return_request_items`, `return_status_history`

### 6. Triple Rewards, Family Planner & Operations
- `reward_accounts` (`points_balance`, `lifetime_points`, `cashback_balance`, `tier`, `referral_code`)
- `reward_transactions` (idempotent via `uq_user_ref (user_id, reference_id)`)
- `household_groups`, `household_members`, `household_lists`, `household_list_items`
- `coupons`, `product_reviews`, `store_reviews`, `notifications`, `complaints`, `platform_config`, `audit_logs`
