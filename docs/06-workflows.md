# QuickBasket – Order, Payment & Delivery Workflows
Version 1.0 | Phase 1

---

## 1. Order Placement Workflow

```
Step 1  Customer browses stores → selects a store
Step 2  Customer adds products to cart (server-side, store-scoped)
Step 3  Customer hits Checkout
Step 4  Backend /cart/validate re-reads live prices and stock
          → If any item is out-of-stock: return 409 with conflicting items
          → If price changed: return 409 with updated prices
Step 5  Customer selects fulfillment_type:
          A. Home Delivery → selects delivery_management_type:
               i.  QuickBasket partner
               ii. Shopkeeper-managed delivery
          B. Self Pickup
Step 6  Customer selects or enters delivery address (if home delivery)
Step 7  Backend calculates order totals:
          subtotal      = Σ (inventory.price × qty)   [from DB, not client]
          delivery_fee  = base_fee + (distance_km × per_km_rate)
          platform_fee  = platform_config.platform_fee_flat
          discount      = applied coupon (Phase 2)
          grand_total   = subtotal + delivery_fee + platform_fee − discount
Step 8  Customer selects payment method:
          A. Online (Razorpay)
          B. Cash on Delivery
Step 9  POST /orders → backend:
          a. Opens DB transaction
          b. Re-checks stock for every item
          c. Reserves stock (quantity_available -= qty) for each item
          d. Creates orders row (status = placed)
          e. Creates order_items rows (with price snapshot)
          f. Creates commissions row
          g. Commits transaction
Step 10 Order created → notifications dispatched:
          → Customer: "Order placed successfully"
          → Shopkeeper: "New order received"
```

---

## 2. Payment Workflows

### 2A. Online Payment (Razorpay)

```
Customer clicks Pay
  │
  ▼
POST /payments/create-order { order_id }
  Backend:
    - Creates Razorpay order via SDK → gets razorpay_order_id
    - Inserts payments row (status = created)
    - Returns { razorpay_order_id, amount, currency, key_id }
  │
  ▼
Frontend opens Razorpay Checkout modal
  Customer enters card/UPI/netbanking
  Razorpay processes payment
  │
  ├── SUCCESS → Razorpay calls POST /payments/webhook (HMAC-signed)
  │               Backend:
  │                 - Verifies HMAC signature
  │                 - Checks idempotency_key (razorpay_payment_id) not already processed
  │                 - Updates payments.payment_status = paid
  │                 - Updates orders.payment_status = paid
  │                 - Updates orders.order_status = confirmed
  │                 - Creates financial_transactions:
  │                     credit  → shopkeeper  (subtotal − commission)
  │                     credit  → platform    (commission + platform_fee)
  │                     credit  → delivery_partner  (delivery_fee, if QB-managed)
  │                 - Dispatches notifications
  │                 - Returns 200 to Razorpay (stops retries)
  │
  └── FAILURE → orders.payment_status = failed
                 Stock reservation released
                 Customer sees error
```

### 2B. Cash on Delivery

```
Order placed → orders.payment_status = pending_cod
                orders.order_status   = placed

Shopkeeper accepts order → confirmed → preparing → ready

Delivery:
  Option A (QB delivery partner):
    Partner delivers → confirms delivery
    Partner marks cash_collected = true in assignment
    orders.payment_status updated to collected (requires partner confirmation)

  Option B (Shopkeeper delivery):
    Shopkeeper confirms delivery + cash collection
    orders.payment_status = collected

Admin reconciles periodically:
  Marks settlements for collected COD amounts
```

---

## 3. Order Status Flow (Full FSM)

```
PLACED
  │ [Shopkeeper accepts]
  ▼
CONFIRMED
  │ [Shopkeeper starts preparing]
  ▼
PREPARING
  │ [Shopkeeper marks ready]
  ▼
READY
  ├── [fulfillment = self_pickup]
  │       Customer arrives → Shopkeeper scans/enters pickup_code
  │       → DELIVERED  (payment marked collected if COD)
  │
  ├── [delivery_management = shopkeeper]
  │       Shopkeeper assigns own rider
  │       Shopkeeper updates status manually
  │       → OUT_FOR_DELIVERY → DELIVERED
  │
  └── [delivery_management = quickbasket]
          System finds nearest online DP
          → ASSIGNED (delivery_assignments row created)
                │ [DP accepts within timeout]
                ▼
            PICKED_UP
                │ [DP departs store]
                ▼
            OUT_FOR_DELIVERY
                │ [DP marks delivered]
                ▼
            DELIVERED

CANCELLATION (from PLACED, CONFIRMED, or PREPARING):
  → CANCELLED
  → Stock restored via compensating DB transaction
  → If payment was PAID: REFUND_REQUESTED → REFUNDED (via gateway)
  → Financial reversal entries created
```

---

## 4. Delivery Assignment Workflow (QB-Managed)

```
Order reaches READY status (QB-managed)
  │
  ▼
Fulfillment service queries:
  SELECT dp FROM delivery_partner_profiles
  WHERE availability_status = 'online'
    AND city_id = order.city_id
    AND (no active assignment)
  ORDER BY distance(dp.last_location, store.location) ASC
  LIMIT 1
  │
  ▼
Create delivery_assignments row (status = pending)
Notify delivery partner via Socket.IO + push notification
Start assignment_timeout_minutes countdown
  │
  ├── [DP accepts within timeout]
  │     assignment_status = accepted
  │     order_status = assigned
  │     Notify customer
  │
  └── [DP rejects or timeout]
        Find next nearest partner
        Repeat up to 3 attempts
        If no partner found → notify shopkeeper + admin
```

---

## 5. Live GPS Tracking Workflow

```
DP accepts delivery
  │
  ▼
DP app connects to Socket.IO  /tracking namespace
  JWT verified on handshake
  DP joins room: order:<order_id>
  Customer joins same room: order:<order_id>
  │
  ▼
Every 10 seconds (DP app):
  POST /delivery/location { assignment_id, lat, lng }
    → backend inserts location_updates row
    → backend emits via Socket.IO to room order:<order_id>:
        { event: 'location_update', lat, lng, timestamp }
  │
  ▼
Order reaches DELIVERED or CANCELLED:
  Backend emits 'tracking_ended' to room
  DP and Customer leave room
  Location sharing stops
  DP disconnect from room
```

---

## 6. Financial Calculation Workflow

Triggered after payment confirmed (online) or order placed (COD):

```
Input values (all from DB):
  order.subtotal         = S
  order.delivery_fee     = D
  order.platform_fee     = F
  platform_commission_%  = C  (from platform_config)

Calculations:
  platform_commission    = S × C / 100
  shopkeeper_net         = S − platform_commission
  delivery_partner_earn  = D   (only if QB-managed delivery)
  platform_revenue       = platform_commission + F

Records created in financial_transactions:
  { beneficiary_type: 'shopkeeper',       amount: shopkeeper_net,        type: 'credit' }
  { beneficiary_type: 'platform',         amount: platform_revenue,      type: 'credit' }
  { beneficiary_type: 'delivery_partner', amount: delivery_partner_earn, type: 'delivery_earning' }
  { beneficiary_type: 'platform',         amount: platform_commission,   type: 'commission' }

Commissions table:
  { order_id, store_id, commission_rate: C, commission_amount: platform_commission }

On cancellation + refund:
  Reversal entries created (same amounts, type: 'reversal')
  Original entries never modified
```

---

## 7. Store Review Flow

```
Order reaches DELIVERED status
  │
  ▼
Customer eligible to submit one store review per order
One product review per order_item
  │
  ▼
POST /reviews/store  { order_id, overall_rating, ... }
  Backend checks:
    orders.customer_id = req.user.user_id
    orders.order_status = 'delivered'
    No existing store_reviews row for (order_id, customer_id)
  │
  ▼
Review inserted
stores.avg_rating recalculated:
  UPDATE stores SET
    avg_rating = (SELECT AVG(overall_rating) FROM store_reviews WHERE store_id = ? AND status = 'visible'),
    review_count = review_count + 1
  WHERE store_id = ?
```

---

## 8. Low-Stock Alert Workflow

Triggered on every inventory update and after each order placement:

```
After stock is decremented for order:
  FOR EACH order_item:
    IF inventory.quantity_available <= platform_config.low_stock_threshold:
      SET inventory.availability_status = 'low_stock'
      CREATE notification for shopkeeper: { type: 'low_stock', product_name, qty }

    IF inventory.quantity_available <= 0:
      SET inventory.availability_status = 'out_of_stock'
      SET inventory.is_listed = 0  (auto-hide from customer browse)
```
