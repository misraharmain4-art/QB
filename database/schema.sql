-- =============================================================================
-- QuickBasket – Complete MySQL 8 Database Schema
-- Version 1.0 | Phase 1
-- =============================================================================
-- Run order matters because of foreign-key constraints.
-- Execute this file against a fresh database:
--   mysql -u root -p quickbasket_db < schema.sql
-- =============================================================================

SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = 'STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION';

-- =============================================================================
-- SECTION 1 – GEOGRAPHY
-- =============================================================================

CREATE TABLE IF NOT EXISTS cities (
  city_id      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  city_name    VARCHAR(100) NOT NULL,
  state        VARCHAR(100) NOT NULL,
  country      VARCHAR(100) NOT NULL DEFAULT 'India',
  status       ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_city_name_state (city_name, state)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS service_areas (
  area_id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  city_id              INT UNSIGNED NOT NULL,
  area_name            VARCHAR(150) NOT NULL,
  pincode              VARCHAR(10)  NOT NULL,
  service_radius_km    DECIMAL(6,2) NOT NULL DEFAULT 5.00,
  status               ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_city_id (city_id),
  INDEX idx_pincode (pincode),
  CONSTRAINT fk_sa_city FOREIGN KEY (city_id) REFERENCES cities(city_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- SECTION 2 – USERS & AUTHENTICATION
-- =============================================================================

CREATE TABLE IF NOT EXISTS users (
  user_id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(150) NOT NULL,
  email          VARCHAR(254) NOT NULL,
  password_hash  VARCHAR(255) NULL COMMENT 'NULL for OAuth-only accounts',
  role           ENUM('customer','shopkeeper','delivery_partner','admin') NOT NULL DEFAULT 'customer',
  auth_provider  ENUM('email','google') NOT NULL DEFAULT 'email',
  google_id      VARCHAR(255) NULL,
  status         ENUM('active','suspended','deleted') NOT NULL DEFAULT 'active',
  email_verified TINYINT(1)   NOT NULL DEFAULT 0,
  avatar_url     VARCHAR(500) NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_email (email),
  UNIQUE KEY uq_google_id (google_id),
  INDEX idx_role (role),
  INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS refresh_tokens (
  token_id    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  token_hash  VARCHAR(255) NOT NULL COMMENT 'SHA-256 hash of the actual token',
  expires_at  TIMESTAMP NOT NULL,
  is_revoked  TINYINT(1)   NOT NULL DEFAULT 0,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_id (user_id),
  INDEX idx_token_hash (token_hash),
  CONSTRAINT fk_rt_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  token_id    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  token_hash  VARCHAR(255) NOT NULL,
  expires_at  TIMESTAMP NOT NULL,
  is_used     TINYINT(1)   NOT NULL DEFAULT 0,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_id (user_id),
  CONSTRAINT fk_prt_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- SECTION 3 – ROLE PROFILES
-- =============================================================================

CREATE TABLE IF NOT EXISTS customer_profiles (
  profile_id       INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id          INT UNSIGNED NOT NULL,
  phone            VARCHAR(20)  NULL,
  default_city_id  INT UNSIGNED NULL,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_id (user_id),
  CONSTRAINT fk_cp_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_cp_city FOREIGN KEY (default_city_id) REFERENCES cities(city_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS shopkeeper_profiles (
  profile_id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id              INT UNSIGNED NOT NULL,
  phone                VARCHAR(20)  NULL,
  business_name        VARCHAR(200) NULL,
  gst_number           VARCHAR(20)  NULL,
  verification_status  ENUM('pending','verified','rejected') NOT NULL DEFAULT 'pending',
  created_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_id (user_id),
  CONSTRAINT fk_sp_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS delivery_partner_profiles (
  profile_id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id             INT UNSIGNED NOT NULL,
  phone               VARCHAR(20)  NULL,
  vehicle_type        ENUM('bicycle','motorcycle','car','other') NOT NULL DEFAULT 'motorcycle',
  vehicle_number      VARCHAR(20)  NULL,
  approval_status     ENUM('pending','approved','rejected','suspended') NOT NULL DEFAULT 'pending',
  availability_status ENUM('online','offline') NOT NULL DEFAULT 'offline',
  city_id             INT UNSIGNED NULL,
  total_earnings      DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_id (user_id),
  CONSTRAINT fk_dp_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_dp_city FOREIGN KEY (city_id) REFERENCES cities(city_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- SECTION 4 – ADDRESSES
-- =============================================================================

CREATE TABLE IF NOT EXISTS addresses (
  address_id    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id       INT UNSIGNED NOT NULL,
  label         VARCHAR(50)  NOT NULL DEFAULT 'Home' COMMENT 'Home, Work, Other',
  address_line1 VARCHAR(255) NOT NULL,
  address_line2 VARCHAR(255) NULL,
  city          VARCHAR(100) NOT NULL,
  state         VARCHAR(100) NOT NULL,
  pincode       VARCHAR(10)  NOT NULL,
  latitude      DECIMAL(10,7) NULL,
  longitude     DECIMAL(10,7) NULL,
  is_default    TINYINT(1)   NOT NULL DEFAULT 0,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_user_id (user_id),
  CONSTRAINT fk_addr_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- SECTION 5 – STORES
-- =============================================================================

CREATE TABLE IF NOT EXISTS stores (
  store_id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_user_id       INT UNSIGNED NOT NULL,
  city_id             INT UNSIGNED NOT NULL,
  area_id             INT UNSIGNED NULL,
  store_name          VARCHAR(200) NOT NULL,
  description         TEXT         NULL,
  store_logo_url      VARCHAR(500) NULL,
  address_line        VARCHAR(255) NOT NULL,
  pincode             VARCHAR(10)  NOT NULL,
  latitude            DECIMAL(10,7) NOT NULL,
  longitude           DECIMAL(10,7) NOT NULL,
  phone               VARCHAR(20)  NULL,
  opens_at            TIME         NOT NULL DEFAULT '08:00:00',
  closes_at           TIME         NOT NULL DEFAULT '22:00:00',
  delivery_radius_km  DECIMAL(6,2) NOT NULL DEFAULT 5.00,
  delivery_enabled    TINYINT(1)   NOT NULL DEFAULT 1,
  pickup_enabled      TINYINT(1)   NOT NULL DEFAULT 1,
  approval_status     ENUM('pending','approved','rejected','suspended') NOT NULL DEFAULT 'pending',
  is_active           TINYINT(1)   NOT NULL DEFAULT 1,
  avg_rating          DECIMAL(3,2) NOT NULL DEFAULT 0.00,
  review_count        INT UNSIGNED NOT NULL DEFAULT 0,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_owner (owner_user_id),
  INDEX idx_city_id (city_id),
  INDEX idx_area_id (area_id),
  INDEX idx_approval (approval_status),
  INDEX idx_lat_lng (latitude, longitude),
  CONSTRAINT fk_store_owner FOREIGN KEY (owner_user_id) REFERENCES users(user_id),
  CONSTRAINT fk_store_city  FOREIGN KEY (city_id)       REFERENCES cities(city_id),
  CONSTRAINT fk_store_area  FOREIGN KEY (area_id)       REFERENCES service_areas(area_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS store_images (
  image_id    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  store_id    INT UNSIGNED NOT NULL,
  image_url   VARCHAR(500) NOT NULL,
  is_primary  TINYINT(1)   NOT NULL DEFAULT 0,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_store_id (store_id),
  CONSTRAINT fk_si_store FOREIGN KEY (store_id) REFERENCES stores(store_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- SECTION 6 – CATEGORIES & PRODUCTS
-- =============================================================================

CREATE TABLE IF NOT EXISTS categories (
  category_id   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  slug          VARCHAR(100) NOT NULL,
  icon_url      VARCHAR(500) NULL,
  display_order INT UNSIGNED NOT NULL DEFAULT 0,
  is_active     TINYINT(1)   NOT NULL DEFAULT 1,
  UNIQUE KEY uq_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
  product_id   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category_id  INT UNSIGNED NOT NULL,
  name         VARCHAR(255) NOT NULL,
  brand        VARCHAR(150) NULL,
  sku          VARCHAR(100) NULL,
  description  TEXT         NULL,
  unit         VARCHAR(50)  NOT NULL DEFAULT 'unit' COMMENT 'kg, g, L, ml, pcs, pack',
  image_url    VARCHAR(500) NULL,
  is_active    TINYINT(1)   NOT NULL DEFAULT 1,
  avg_rating   DECIMAL(3,2) NOT NULL DEFAULT 0.00,
  review_count INT UNSIGNED NOT NULL DEFAULT 0,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_category (category_id),
  INDEX idx_name (name),
  CONSTRAINT fk_prod_cat FOREIGN KEY (category_id) REFERENCES categories(category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS store_inventory (
  inventory_id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  store_id             INT UNSIGNED NOT NULL,
  product_id           INT UNSIGNED NOT NULL,
  price                DECIMAL(10,2) NOT NULL,
  quantity_available   INT          NOT NULL DEFAULT 0,
  unit_label           VARCHAR(50)  NULL COMMENT 'e.g. 500g packet',
  availability_status  ENUM('in_stock','low_stock','out_of_stock') NOT NULL DEFAULT 'in_stock',
  is_listed            TINYINT(1)   NOT NULL DEFAULT 1,
  updated_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_store_product (store_id, product_id),
  INDEX idx_store_id (store_id),
  INDEX idx_product_id (product_id),
  CONSTRAINT fk_inv_store   FOREIGN KEY (store_id)   REFERENCES stores(store_id)   ON DELETE CASCADE,
  CONSTRAINT fk_inv_product FOREIGN KEY (product_id) REFERENCES products(product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- SECTION 7 – CART
-- =============================================================================

CREATE TABLE IF NOT EXISTS carts (
  cart_id     INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  customer_id INT UNSIGNED NOT NULL,
  store_id    INT UNSIGNED NOT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_customer_store (customer_id, store_id),
  CONSTRAINT fk_cart_customer FOREIGN KEY (customer_id) REFERENCES users(user_id)  ON DELETE CASCADE,
  CONSTRAINT fk_cart_store    FOREIGN KEY (store_id)    REFERENCES stores(store_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cart_items (
  cart_item_id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  cart_id              INT UNSIGNED NOT NULL,
  inventory_id         INT UNSIGNED NOT NULL,
  quantity             INT          NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price_snapshot  DECIMAL(10,2) NOT NULL,
  added_at             TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_cart_inventory (cart_id, inventory_id),
  INDEX idx_cart_id (cart_id),
  CONSTRAINT fk_ci_cart      FOREIGN KEY (cart_id)      REFERENCES carts(cart_id)           ON DELETE CASCADE,
  CONSTRAINT fk_ci_inventory FOREIGN KEY (inventory_id) REFERENCES store_inventory(inventory_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- SECTION 8 – ORDERS
-- =============================================================================

CREATE TABLE IF NOT EXISTS orders (
  order_id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  customer_id             INT UNSIGNED NOT NULL,
  store_id                INT UNSIGNED NOT NULL,
  city_id                 INT UNSIGNED NOT NULL,
  delivery_address_id     INT UNSIGNED NULL COMMENT 'NULL for self-pickup',
  fulfillment_type        ENUM('home_delivery','self_pickup') NOT NULL,
  delivery_management_type ENUM('quickbasket','shopkeeper','self_pickup') NOT NULL,
  order_status            ENUM(
                            'placed','confirmed','preparing','ready',
                            'assigned','picked_up','out_for_delivery',
                            'delivered','cancelled','refund_requested','refunded'
                          ) NOT NULL DEFAULT 'placed',
  payment_status          ENUM(
                            'pending','pending_cod','paid','failed',
                            'refund_initiated','refunded'
                          ) NOT NULL DEFAULT 'pending',
  subtotal                DECIMAL(12,2) NOT NULL,
  delivery_fee            DECIMAL(8,2)  NOT NULL DEFAULT 0.00,
  platform_fee            DECIMAL(8,2)  NOT NULL DEFAULT 0.00,
  discount                DECIMAL(8,2)  NOT NULL DEFAULT 0.00,
  grand_total             DECIMAL(12,2) NOT NULL,
  pickup_code             VARCHAR(10)   NULL,
  cancellation_reason     TEXT          NULL,
  notes                   TEXT          NULL,
  created_at              TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at              TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_customer_id (customer_id),
  INDEX idx_store_id (store_id),
  INDEX idx_city_id (city_id),
  INDEX idx_order_status (order_status),
  INDEX idx_payment_status (payment_status),
  INDEX idx_created_at (created_at),
  CONSTRAINT fk_ord_customer FOREIGN KEY (customer_id)         REFERENCES users(user_id),
  CONSTRAINT fk_ord_store    FOREIGN KEY (store_id)            REFERENCES stores(store_id),
  CONSTRAINT fk_ord_city     FOREIGN KEY (city_id)             REFERENCES cities(city_id),
  CONSTRAINT fk_ord_address  FOREIGN KEY (delivery_address_id) REFERENCES addresses(address_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_items (
  order_item_id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id              INT UNSIGNED NOT NULL,
  inventory_id          INT UNSIGNED NOT NULL,
  product_id            INT UNSIGNED NOT NULL,
  product_name_snapshot VARCHAR(255) NOT NULL,
  unit_price_snapshot   DECIMAL(10,2) NOT NULL,
  quantity              INT          NOT NULL CHECK (quantity > 0),
  line_total            DECIMAL(12,2) NOT NULL,
  INDEX idx_order_id (order_id),
  CONSTRAINT fk_oi_order     FOREIGN KEY (order_id)     REFERENCES orders(order_id)          ON DELETE CASCADE,
  CONSTRAINT fk_oi_inventory FOREIGN KEY (inventory_id) REFERENCES store_inventory(inventory_id),
  CONSTRAINT fk_oi_product   FOREIGN KEY (product_id)   REFERENCES products(product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- SECTION 9 – DELIVERY ASSIGNMENTS & GPS
-- =============================================================================

CREATE TABLE IF NOT EXISTS delivery_assignments (
  assignment_id      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id           INT UNSIGNED NOT NULL,
  management_type    ENUM('quickbasket','shopkeeper') NOT NULL,
  delivery_partner_id INT UNSIGNED NULL,
  assignment_status  ENUM('pending','accepted','rejected','picked_up','delivered','cancelled') NOT NULL DEFAULT 'pending',
  earning_amount     DECIMAL(8,2)  NOT NULL DEFAULT 0.00,
  assigned_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  accepted_at        TIMESTAMP NULL,
  picked_up_at       TIMESTAMP NULL,
  delivered_at       TIMESTAMP NULL,
  INDEX idx_order_id (order_id),
  INDEX idx_partner_id (delivery_partner_id),
  CONSTRAINT fk_da_order   FOREIGN KEY (order_id)            REFERENCES orders(order_id),
  CONSTRAINT fk_da_partner FOREIGN KEY (delivery_partner_id) REFERENCES users(user_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS location_updates (
  update_id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  assignment_id       INT UNSIGNED NOT NULL,
  delivery_partner_id INT UNSIGNED NOT NULL,
  latitude            DECIMAL(10,7) NOT NULL,
  longitude           DECIMAL(10,7) NOT NULL,
  recorded_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_assignment_id (assignment_id),
  INDEX idx_recorded_at (recorded_at),
  CONSTRAINT fk_lu_assignment FOREIGN KEY (assignment_id)       REFERENCES delivery_assignments(assignment_id) ON DELETE CASCADE,
  CONSTRAINT fk_lu_partner    FOREIGN KEY (delivery_partner_id) REFERENCES users(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- SECTION 10 – PAYMENTS & FINANCE
-- =============================================================================

CREATE TABLE IF NOT EXISTS payments (
  payment_id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id          INT UNSIGNED NOT NULL,
  payment_method    ENUM('razorpay','cashfree','cod') NOT NULL,
  gateway_reference VARCHAR(255) NULL COMMENT 'razorpay_payment_id or cashfree_cf_payment_id',
  idempotency_key   VARCHAR(255) NULL COMMENT 'Used to prevent duplicate webhook processing',
  amount            DECIMAL(12,2) NOT NULL,
  payment_status    ENUM('created','pending','paid','failed','refunded') NOT NULL DEFAULT 'created',
  verified_at       TIMESTAMP NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_idempotency (idempotency_key),
  INDEX idx_order_id (order_id),
  CONSTRAINT fk_pay_order FOREIGN KEY (order_id) REFERENCES orders(order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS financial_transactions (
  transaction_id   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id         INT UNSIGNED NOT NULL,
  beneficiary_type ENUM('platform','shopkeeper','delivery_partner') NOT NULL,
  beneficiary_id   INT UNSIGNED NOT NULL COMMENT 'user_id of the beneficiary',
  transaction_type ENUM('credit','debit','commission','delivery_earning','refund','reversal') NOT NULL,
  amount           DECIMAL(12,2) NOT NULL,
  status           ENUM('pending','completed','failed') NOT NULL DEFAULT 'pending',
  reference_id     VARCHAR(255)  NULL,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_order_id (order_id),
  INDEX idx_beneficiary (beneficiary_type, beneficiary_id),
  CONSTRAINT fk_ft_order FOREIGN KEY (order_id) REFERENCES orders(order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS commissions (
  commission_id     INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id          INT UNSIGNED NOT NULL,
  store_id          INT UNSIGNED NOT NULL,
  commission_rate   DECIMAL(5,2)  NOT NULL COMMENT 'Percentage, e.g. 5.00',
  commission_amount DECIMAL(12,2) NOT NULL,
  calculated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_order_id (order_id),
  CONSTRAINT fk_comm_order FOREIGN KEY (order_id) REFERENCES orders(order_id),
  CONSTRAINT fk_comm_store FOREIGN KEY (store_id) REFERENCES stores(store_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS settlements (
  settlement_id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  beneficiary_type     ENUM('shopkeeper','delivery_partner') NOT NULL,
  beneficiary_id       INT UNSIGNED NOT NULL,
  amount               DECIMAL(12,2) NOT NULL,
  settlement_status    ENUM('pending','processing','completed','failed') NOT NULL DEFAULT 'pending',
  settlement_reference VARCHAR(255) NULL,
  settled_at           TIMESTAMP NULL,
  created_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_beneficiary (beneficiary_type, beneficiary_id),
  INDEX idx_status (settlement_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS refunds (
  refund_id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id           INT UNSIGNED NOT NULL,
  payment_id         INT UNSIGNED NOT NULL,
  amount             DECIMAL(12,2) NOT NULL,
  status             ENUM('initiated','processing','completed','failed') NOT NULL DEFAULT 'initiated',
  gateway_refund_id  VARCHAR(255) NULL,
  reason             TEXT NULL,
  created_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  processed_at       TIMESTAMP NULL,
  INDEX idx_order_id (order_id),
  CONSTRAINT fk_refund_order   FOREIGN KEY (order_id)   REFERENCES orders(order_id),
  CONSTRAINT fk_refund_payment FOREIGN KEY (payment_id) REFERENCES payments(payment_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Commission configuration (admin-managed)
CREATE TABLE IF NOT EXISTS platform_config (
  config_key   VARCHAR(100) PRIMARY KEY,
  config_value VARCHAR(500) NOT NULL,
  description  TEXT NULL,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- SECTION 11 – REVIEWS
-- =============================================================================

CREATE TABLE IF NOT EXISTS product_reviews (
  review_id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_item_id    INT UNSIGNED NOT NULL,
  customer_id      INT UNSIGNED NOT NULL,
  product_id       INT UNSIGNED NOT NULL,
  store_id         INT UNSIGNED NOT NULL,
  rating           TINYINT      NOT NULL CHECK (rating BETWEEN 1 AND 5),
  quality_rating   TINYINT      NULL     CHECK (quality_rating BETWEEN 1 AND 5),
  freshness_rating TINYINT      NULL     CHECK (freshness_rating BETWEEN 1 AND 5),
  packaging_rating TINYINT      NULL     CHECK (packaging_rating BETWEEN 1 AND 5),
  comment          TEXT         NULL,
  status           ENUM('visible','hidden','reported') NOT NULL DEFAULT 'visible',
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_order_item_customer (order_item_id, customer_id),
  INDEX idx_product_id (product_id),
  INDEX idx_store_id (store_id),
  CONSTRAINT fk_pr_order_item FOREIGN KEY (order_item_id) REFERENCES order_items(order_item_id),
  CONSTRAINT fk_pr_customer   FOREIGN KEY (customer_id)   REFERENCES users(user_id),
  CONSTRAINT fk_pr_product    FOREIGN KEY (product_id)    REFERENCES products(product_id),
  CONSTRAINT fk_pr_store      FOREIGN KEY (store_id)      REFERENCES stores(store_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS store_reviews (
  review_id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id             INT UNSIGNED NOT NULL,
  customer_id          INT UNSIGNED NOT NULL,
  store_id             INT UNSIGNED NOT NULL,
  overall_rating       TINYINT      NOT NULL CHECK (overall_rating BETWEEN 1 AND 5),
  cleanliness_rating   TINYINT      NULL     CHECK (cleanliness_rating BETWEEN 1 AND 5),
  availability_rating  TINYINT      NULL     CHECK (availability_rating BETWEEN 1 AND 5),
  service_rating       TINYINT      NULL     CHECK (service_rating BETWEEN 1 AND 5),
  comment              TEXT         NULL,
  status               ENUM('visible','hidden','reported') NOT NULL DEFAULT 'visible',
  created_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_order_customer (order_id, customer_id),
  INDEX idx_store_id (store_id),
  CONSTRAINT fk_sr_order    FOREIGN KEY (order_id)    REFERENCES orders(order_id),
  CONSTRAINT fk_sr_customer FOREIGN KEY (customer_id) REFERENCES users(user_id),
  CONSTRAINT fk_sr_store    FOREIGN KEY (store_id)    REFERENCES stores(store_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- SECTION 12 – NOTIFICATIONS & SUPPORT
-- =============================================================================

CREATE TABLE IF NOT EXISTS notifications (
  notification_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id         INT UNSIGNED NOT NULL,
  type            VARCHAR(80)  NOT NULL COMMENT 'order_confirmed, low_stock, etc.',
  title           VARCHAR(200) NOT NULL,
  body            TEXT         NOT NULL,
  metadata        JSON         NULL,
  is_read         TINYINT(1)   NOT NULL DEFAULT 0,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_id_read (user_id, is_read),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS complaints (
  complaint_id      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reporter_user_id  INT UNSIGNED NOT NULL,
  order_id          INT UNSIGNED NULL,
  complaint_type    ENUM('order_issue','product_quality','delivery','payment','store','other') NOT NULL,
  description       TEXT         NOT NULL,
  status            ENUM('open','in_review','resolved','closed') NOT NULL DEFAULT 'open',
  resolution_note   TEXT NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at       TIMESTAMP NULL,
  INDEX idx_reporter (reporter_user_id),
  INDEX idx_status (status),
  CONSTRAINT fk_comp_reporter FOREIGN KEY (reporter_user_id) REFERENCES users(user_id),
  CONSTRAINT fk_comp_order    FOREIGN KEY (order_id)         REFERENCES orders(order_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  log_id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_user_id INT UNSIGNED NULL,
  action        VARCHAR(100) NOT NULL,
  target_table  VARCHAR(100) NOT NULL,
  target_id     INT UNSIGNED NULL,
  before_state  JSON NULL,
  after_state   JSON NULL,
  ip_address    VARCHAR(45)  NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_actor (actor_user_id),
  INDEX idx_target (target_table, target_id),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- =============================================================================
-- DEFAULT PLATFORM CONFIGURATION
-- =============================================================================

INSERT INTO platform_config (config_key, config_value, description) VALUES
  ('platform_commission_rate',   '5.00',  'Platform commission percentage on product subtotal'),
  ('platform_fee_flat',          '10.00', 'Flat platform fee per order in INR'),
  ('delivery_fee_per_km',        '5.00',  'Per-km delivery charge in INR'),
  ('delivery_fee_base',          '20.00', 'Base delivery fee in INR'),
  ('delivery_partner_earn_base', '20.00', 'Base earning for delivery partner per delivery in INR'),
  ('low_stock_threshold',        '5',     'Quantity at or below which low_stock status is set'),
  ('assignment_timeout_minutes', '5',     'Minutes delivery partner has to accept before reassignment')
ON DUPLICATE KEY UPDATE config_value = VALUES(config_value);
