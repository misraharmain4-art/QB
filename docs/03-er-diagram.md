# QuickBasket – Entity-Relationship Diagram (Textual)
Version 1.0 | Phase 1

The Mermaid diagram below documents every table and its foreign-key
relationships. Use a Mermaid renderer (e.g. mermaid.live) to view it visually.

```mermaid
erDiagram

  %% ── GEOGRAPHY ──────────────────────────────────────────────────
  cities {
    INT city_id PK
    VARCHAR city_name
    VARCHAR state
    VARCHAR country
    ENUM status
    TIMESTAMP created_at
  }

  service_areas {
    INT area_id PK
    INT city_id FK
    VARCHAR area_name
    VARCHAR pincode
    DECIMAL service_radius_km
    ENUM status
    TIMESTAMP created_at
  }

  cities ||--o{ service_areas : "has"

  %% ── USERS ──────────────────────────────────────────────────────
  users {
    INT user_id PK
    VARCHAR name
    VARCHAR email
    VARCHAR password_hash
    ENUM role
    ENUM auth_provider
    VARCHAR google_id
    ENUM status
    TIMESTAMP created_at
    TIMESTAMP updated_at
  }

  customer_profiles {
    INT profile_id PK
    INT user_id FK
    VARCHAR phone
    INT default_city_id FK
    TIMESTAMP created_at
  }

  shopkeeper_profiles {
    INT profile_id PK
    INT user_id FK
    VARCHAR phone
    VARCHAR business_name
    VARCHAR gst_number
    ENUM verification_status
    TIMESTAMP created_at
  }

  delivery_partner_profiles {
    INT profile_id PK
    INT user_id FK
    VARCHAR phone
    VARCHAR vehicle_type
    VARCHAR vehicle_number
    ENUM approval_status
    ENUM availability_status
    DECIMAL total_earnings
    INT city_id FK
    TIMESTAMP created_at
  }

  users ||--o| customer_profiles : "has"
  users ||--o| shopkeeper_profiles : "has"
  users ||--o| delivery_partner_profiles : "has"
  users ||--o{ addresses : "has"

  addresses {
    INT address_id PK
    INT user_id FK
    VARCHAR label
    VARCHAR address_line1
    VARCHAR address_line2
    VARCHAR city
    VARCHAR state
    VARCHAR pincode
    DECIMAL latitude
    DECIMAL longitude
    TINYINT is_default
    TIMESTAMP created_at
  }

  %% ── STORES ──────────────────────────────────────────────────────
  stores {
    INT store_id PK
    INT owner_user_id FK
    INT city_id FK
    INT area_id FK
    VARCHAR store_name
    TEXT description
    VARCHAR store_logo_url
    DECIMAL latitude
    DECIMAL longitude
    VARCHAR address_line
    VARCHAR pincode
    VARCHAR phone
    TIME opens_at
    TIME closes_at
    DECIMAL delivery_radius_km
    TINYINT delivery_enabled
    TINYINT pickup_enabled
    ENUM approval_status
    TINYINT is_active
    FLOAT avg_rating
    INT review_count
    TIMESTAMP created_at
    TIMESTAMP updated_at
  }

  store_images {
    INT image_id PK
    INT store_id FK
    VARCHAR image_url
    TINYINT is_primary
    TIMESTAMP created_at
  }

  cities ||--o{ stores : "contains"
  service_areas ||--o{ stores : "serves"
  users ||--o{ stores : "owns"
  stores ||--o{ store_images : "has"

  %% ── CATEGORIES & PRODUCTS ───────────────────────────────────────
  categories {
    INT category_id PK
    VARCHAR name
    VARCHAR icon_url
    VARCHAR slug
    INT display_order
    TINYINT is_active
  }

  products {
    INT product_id PK
    INT category_id FK
    VARCHAR name
    VARCHAR brand
    VARCHAR sku
    TEXT description
    VARCHAR unit
    VARCHAR image_url
    TINYINT is_active
    TIMESTAMP created_at
    TIMESTAMP updated_at
  }

  store_inventory {
    INT inventory_id PK
    INT store_id FK
    INT product_id FK
    DECIMAL price
    INT quantity_available
    VARCHAR unit_label
    ENUM availability_status
    TINYINT is_listed
    TIMESTAMP updated_at
  }

  categories ||--o{ products : "contains"
  products ||--o{ store_inventory : "listed_in"
  stores ||--o{ store_inventory : "carries"

  %% ── CART ────────────────────────────────────────────────────────
  carts {
    INT cart_id PK
    INT customer_id FK
    INT store_id FK
    TIMESTAMP created_at
    TIMESTAMP updated_at
  }

  cart_items {
    INT cart_item_id PK
    INT cart_id FK
    INT inventory_id FK
    INT quantity
    DECIMAL unit_price_snapshot
    TIMESTAMP added_at
  }

  users ||--o{ carts : "has"
  stores ||--o{ carts : "source"
  carts ||--o{ cart_items : "contains"
  store_inventory ||--o{ cart_items : "references"

  %% ── ORDERS ──────────────────────────────────────────────────────
  orders {
    INT order_id PK
    INT customer_id FK
    INT store_id FK
    INT city_id FK
    INT delivery_address_id FK
    ENUM fulfillment_type
    ENUM delivery_management_type
    ENUM order_status
    ENUM payment_status
    DECIMAL subtotal
    DECIMAL delivery_fee
    DECIMAL platform_fee
    DECIMAL discount
    DECIMAL grand_total
    VARCHAR pickup_code
    TEXT cancellation_reason
    TIMESTAMP created_at
    TIMESTAMP updated_at
  }

  order_items {
    INT order_item_id PK
    INT order_id FK
    INT inventory_id FK
    INT product_id FK
    VARCHAR product_name_snapshot
    DECIMAL unit_price_snapshot
    INT quantity
    DECIMAL line_total
  }

  users ||--o{ orders : "places"
  stores ||--o{ orders : "receives"
  orders ||--o{ order_items : "contains"
  addresses ||--o{ orders : "delivered_to"

  %% ── DELIVERY ────────────────────────────────────────────────────
  delivery_assignments {
    INT assignment_id PK
    INT order_id FK
    ENUM management_type
    INT delivery_partner_id FK
    ENUM assignment_status
    TIMESTAMP assigned_at
    TIMESTAMP accepted_at
    TIMESTAMP picked_up_at
    TIMESTAMP delivered_at
    DECIMAL earning_amount
  }

  location_updates {
    INT update_id PK
    INT assignment_id FK
    INT delivery_partner_id FK
    DECIMAL latitude
    DECIMAL longitude
    TIMESTAMP recorded_at
  }

  orders ||--o{ delivery_assignments : "assigned_via"
  users ||--o{ delivery_assignments : "fulfilled_by"
  delivery_assignments ||--o{ location_updates : "tracked_by"

  %% ── PAYMENTS & FINANCE ──────────────────────────────────────────
  payments {
    INT payment_id PK
    INT order_id FK
    ENUM payment_method
    VARCHAR gateway_reference
    VARCHAR idempotency_key
    DECIMAL amount
    ENUM payment_status
    TIMESTAMP verified_at
    TIMESTAMP created_at
  }

  financial_transactions {
    INT transaction_id PK
    INT order_id FK
    ENUM beneficiary_type
    INT beneficiary_id
    ENUM transaction_type
    DECIMAL amount
    ENUM status
    VARCHAR reference_id
    TIMESTAMP created_at
  }

  commissions {
    INT commission_id PK
    INT order_id FK
    INT store_id FK
    DECIMAL commission_rate
    DECIMAL commission_amount
    TIMESTAMP calculated_at
  }

  settlements {
    INT settlement_id PK
    ENUM beneficiary_type
    INT beneficiary_id
    DECIMAL amount
    ENUM settlement_status
    VARCHAR settlement_reference
    TIMESTAMP settled_at
    TIMESTAMP created_at
  }

  refunds {
    INT refund_id PK
    INT order_id FK
    INT payment_id FK
    DECIMAL amount
    ENUM status
    VARCHAR gateway_refund_id
    TEXT reason
    TIMESTAMP created_at
    TIMESTAMP processed_at
  }

  orders ||--o{ payments : "paid_via"
  orders ||--o{ financial_transactions : "generates"
  orders ||--o{ commissions : "incurs"
  orders ||--o{ refunds : "may_trigger"

  %% ── REVIEWS ─────────────────────────────────────────────────────
  product_reviews {
    INT review_id PK
    INT order_item_id FK
    INT customer_id FK
    INT product_id FK
    INT store_id FK
    TINYINT rating
    TEXT comment
    TINYINT quality_rating
    TINYINT freshness_rating
    TINYINT packaging_rating
    ENUM status
    TIMESTAMP created_at
  }

  store_reviews {
    INT review_id PK
    INT order_id FK
    INT customer_id FK
    INT store_id FK
    TINYINT overall_rating
    TINYINT cleanliness_rating
    TINYINT availability_rating
    TINYINT service_rating
    TEXT comment
    ENUM status
    TIMESTAMP created_at
  }

  orders ||--o{ store_reviews : "reviewed_in"
  order_items ||--o{ product_reviews : "reviewed_in"

  %% ── NOTIFICATIONS & SUPPORT ─────────────────────────────────────
  notifications {
    INT notification_id PK
    INT user_id FK
    VARCHAR type
    VARCHAR title
    TEXT body
    JSON metadata
    TINYINT is_read
    TIMESTAMP created_at
  }

  complaints {
    INT complaint_id PK
    INT reporter_user_id FK
    INT order_id FK
    ENUM complaint_type
    TEXT description
    ENUM status
    TEXT resolution_note
    TIMESTAMP created_at
    TIMESTAMP resolved_at
  }

  audit_logs {
    INT log_id PK
    INT actor_user_id FK
    VARCHAR action
    VARCHAR target_table
    INT target_id
    JSON before_state
    JSON after_state
    VARCHAR ip_address
    TIMESTAMP created_at
  }

  password_reset_tokens {
    INT token_id PK
    INT user_id FK
    VARCHAR token_hash
    TIMESTAMP expires_at
    TINYINT is_used
    TIMESTAMP created_at
  }

  refresh_tokens {
    INT token_id PK
    INT user_id FK
    VARCHAR token_hash
    TIMESTAMP expires_at
    TINYINT is_revoked
    TIMESTAMP created_at
  }
```

---

## Key Design Decisions

### Store-scoped inventory
`store_inventory` is the bridge between a global `products` catalogue and a
specific `stores` row. Each store sets its own price, quantity, and listing
status. The same product at two different stores is two independent inventory
rows.

### Snapshot pricing in orders
`order_items.unit_price_snapshot` captures the price at the moment of order
placement. If the shopkeeper later changes the price, historical orders are
unaffected.

### Separate order_status and payment_status
An order can be DELIVERED while payment_status is PENDING_COD. These two
state machines run independently.

### Idempotency on payments
`payments.idempotency_key` (set to `razorpay_payment_id`) prevents a webhook
retry from inserting a duplicate payment row.

### Immutable financial_transactions
Financial entries are never updated. Reversals are new rows with negative
amounts or a REVERSAL transaction_type.

### Soft deletes via status columns
No hard DELETE on users, stores, or products. `status` / `is_active` flags
control visibility. This preserves referential integrity for historical orders.
