/**
 * QuickBasket – Idempotent Schema Sync & Seed Script
 * Ensures all 26+ tables from database/schema.sql exist, reconciles any column/ENUM
 * differences from create-tables.sql, and seeds initial categories, products, stores,
 * platform_config, and demo accounts without deleting existing user data.
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

async function addColumnIfMissing(conn, table, column, definition) {
  const [cols] = await conn.query(`SHOW COLUMNS FROM \`${table}\` LIKE ?`, [column]);
  if (cols.length === 0) {
    await conn.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    console.log(`  + Added column ${table}.${column}`);
  }
}

async function syncDatabase() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'quickbasket',
    multipleStatements: true,
    allowPublicKeyRetrieval: true,
  });

  try {
    console.log('1. Applying database/schema.sql (CREATE TABLE IF NOT EXISTS)...');
    const schemaSql = fs.readFileSync(path.join(__dirname, '..', 'database', 'schema.sql'), 'utf8');
    await conn.query(schemaSql);

    console.log('2. Reconciling columns/ENUMs with schema.sql...');
    await addColumnIfMissing(conn, 'addresses', 'label', "VARCHAR(50) NOT NULL DEFAULT 'Home'");
    await addColumnIfMissing(conn, 'products', 'sku', 'VARCHAR(100) NULL');
    await addColumnIfMissing(conn, 'products', 'cloudinary_public_id', 'VARCHAR(255) NULL');
    await addColumnIfMissing(conn, 'products', 'approval_status', "ENUM('draft','pending','approved','rejected','suspended','archived') NOT NULL DEFAULT 'approved'");
    await addColumnIfMissing(conn, 'products', 'discount_price', 'DECIMAL(10,2) NULL');
    await addColumnIfMissing(conn, 'products', 'ingredients', 'TEXT NULL');
    await addColumnIfMissing(conn, 'products', 'storage_instructions', 'VARCHAR(255) NULL');
    await addColumnIfMissing(conn, 'stores', 'cloudinary_public_id', 'VARCHAR(255) NULL');
    await addColumnIfMissing(conn, 'complaints', 'photo_url', 'VARCHAR(500) NULL');
    await addColumnIfMissing(conn, 'complaints', 'order_item_id', 'INT UNSIGNED NULL');
    await addColumnIfMissing(conn, 'inventory_batches', 'last_verified_at', 'TIMESTAMP NULL');
    await addColumnIfMissing(conn, 'inventory_batches', 'damaged_qty', 'INT UNSIGNED NOT NULL DEFAULT 0');
    await addColumnIfMissing(conn, 'inventory_batches', 'wastage_qty', 'INT UNSIGNED NOT NULL DEFAULT 0');
    await addColumnIfMissing(conn, 'inventory_batches', 'near_expiry_discount_pct', 'DECIMAL(5,2) NOT NULL DEFAULT 0.00');
    await addColumnIfMissing(conn, 'inventory_batches', 'discount_approved', 'TINYINT(1) NOT NULL DEFAULT 0');
    await addColumnIfMissing(conn, 'users', 'notification_prefs', 'JSON NULL');

    // Create Phase 6/7 & Expiry/Coupons/Delivery Proof tables
    await conn.query(`
      CREATE TABLE IF NOT EXISTS inventory_batches (
        batch_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        store_id INT UNSIGNED NOT NULL,
        inventory_id INT UNSIGNED NULL,
        product_id INT UNSIGNED NOT NULL,
        batch_number VARCHAR(100) NOT NULL,
        mfg_date DATE NULL,
        expiry_date DATE NOT NULL,
        purchase_date DATE NULL,
        purchase_price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        selling_price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        received_qty INT UNSIGNED NOT NULL DEFAULT 0,
        available_qty INT UNSIGNED NOT NULL DEFAULT 0,
        reserved_qty INT UNSIGNED NOT NULL DEFAULT 0,
        supplier_name VARCHAR(150) NULL,
        status ENUM('fresh','expiring_soon','critical','expiring_today','expired','disposed') NOT NULL DEFAULT 'fresh',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_store_prod (store_id, product_id),
        INDEX idx_expiry (expiry_date),
        INDEX idx_status (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE TABLE IF NOT EXISTS expiry_alerts (
        alert_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        batch_id INT UNSIGNED NOT NULL,
        store_id INT UNSIGNED NOT NULL,
        threshold_days INT NOT NULL,
        message VARCHAR(500) NOT NULL,
        is_read TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_batch_threshold (batch_id, threshold_days),
        INDEX idx_store_read (store_id, is_read)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE TABLE IF NOT EXISTS coupons (
        coupon_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        code VARCHAR(50) NOT NULL UNIQUE,
        discount_type ENUM('percentage','fixed') NOT NULL DEFAULT 'percentage',
        discount_value DECIMAL(10,2) NOT NULL,
        min_order_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        max_discount DECIMAL(10,2) NULL,
        usage_limit INT UNSIGNED NULL,
        used_count INT UNSIGNED NOT NULL DEFAULT 0,
        start_date DATE NULL,
        expiry_date DATE NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE TABLE IF NOT EXISTS order_status_history (
        history_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        order_id INT UNSIGNED NOT NULL,
        status VARCHAR(50) NOT NULL,
        changed_by INT UNSIGNED NULL,
        notes VARCHAR(500) NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_order (order_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE TABLE IF NOT EXISTS delivery_proof (
        proof_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        order_id INT UNSIGNED NOT NULL,
        assignment_id INT UNSIGNED NOT NULL,
        delivery_partner_id INT UNSIGNED NOT NULL,
        otp_code VARCHAR(10) NULL,
        latitude DECIMAL(10,7) NULL,
        longitude DECIMAL(10,7) NULL,
        verified_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_order (order_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE TABLE IF NOT EXISTS order_batch_allocations (
        allocation_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        order_id INT UNSIGNED NOT NULL,
        batch_id INT UNSIGNED NOT NULL,
        product_id INT UNSIGNED NOT NULL,
        quantity INT UNSIGNED NOT NULL,
        released TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_order (order_id),
        INDEX idx_batch (batch_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE TABLE IF NOT EXISTS wishlists (
        wishlist_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        customer_id INT UNSIGNED NOT NULL,
        product_id INT UNSIGNED NOT NULL,
        store_id INT UNSIGNED NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_customer_product (customer_id, product_id),
        INDEX idx_customer (customer_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE TABLE IF NOT EXISTS return_policies (
        policy_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        category_id INT UNSIGNED NULL,
        category_slug VARCHAR(80) NULL UNIQUE,
        policy_name VARCHAR(120) NOT NULL,
        return_window_hours INT UNSIGNED NOT NULL DEFAULT 24,
        exchange_allowed TINYINT(1) NOT NULL DEFAULT 1,
        refund_allowed TINYINT(1) NOT NULL DEFAULT 1,
        requires_photo TINYINT(1) NOT NULL DEFAULT 1,
        food_safety_quarantine TINYINT(1) NOT NULL DEFAULT 1,
        description VARCHAR(500) NOT NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE TABLE IF NOT EXISTS return_requests (
        return_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        order_id INT UNSIGNED NOT NULL,
        customer_id INT UNSIGNED NOT NULL,
        store_id INT UNSIGNED NOT NULL,
        request_type ENUM('refund','exchange') NOT NULL DEFAULT 'refund',
        reason ENUM('damaged_product','wrong_product','missing_item','expired_product','poor_quality','incorrect_quantity','not_as_described','other') NOT NULL,
        description TEXT NOT NULL,
        photo_url VARCHAR(500) NULL,
        status ENUM('requested','under_review','approved','rejected','pickup_scheduled','pickup_assigned','picked_up','inspection_pending','inspection_completed','refund_processing','refund_completed','exchange_processing','replacement_dispatched','exchange_completed','cancelled','escalated') NOT NULL DEFAULT 'requested',
        refund_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        exchange_order_id INT UNSIGNED NULL,
        delivery_partner_id INT UNSIGNED NULL,
        inspection_result ENUM('pending','damaged','quarantined','non_resalable','resalable') NOT NULL DEFAULT 'pending',
        resolution_note VARCHAR(500) NULL,
        resolved_by INT UNSIGNED NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_order (order_id),
        INDEX idx_store_status (store_id, status),
        INDEX idx_customer (customer_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE TABLE IF NOT EXISTS return_request_items (
        return_item_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        return_id INT UNSIGNED NOT NULL,
        order_item_id INT UNSIGNED NOT NULL,
        product_id INT UNSIGNED NOT NULL,
        quantity INT UNSIGNED NOT NULL DEFAULT 1,
        unit_price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        replacement_product_id INT UNSIGNED NULL,
        replacement_price DECIMAL(10,2) NULL,
        INDEX idx_return (return_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE TABLE IF NOT EXISTS return_status_history (
        history_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        return_id INT UNSIGNED NOT NULL,
        status VARCHAR(50) NOT NULL,
        changed_by INT UNSIGNED NULL,
        notes VARCHAR(500) NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_return (return_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE TABLE IF NOT EXISTS reward_accounts (
        account_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL UNIQUE,
        points_balance INT NOT NULL DEFAULT 0,
        lifetime_points INT NOT NULL DEFAULT 0,
        cashback_balance DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        tier ENUM('Bronze','Silver','Gold','Neighborhood Champion') NOT NULL DEFAULT 'Bronze',
        referral_code VARCHAR(32) NOT NULL UNIQUE,
        referred_by INT UNSIGNED NULL,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE TABLE IF NOT EXISTS reward_transactions (
        tx_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL,
        role VARCHAR(32) NOT NULL,
        tx_type ENUM('earn_order','earn_referral','earn_milestone','earn_low_waste','redeem','adjustment') NOT NULL,
        points_delta INT NOT NULL DEFAULT 0,
        amount_delta DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        reference_id VARCHAR(100) NOT NULL,
        description VARCHAR(300) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_user_ref (user_id, reference_id),
        INDEX idx_user (user_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE TABLE IF NOT EXISTS household_groups (
        group_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        owner_user_id INT UNSIGNED NOT NULL,
        monthly_budget DECIMAL(10,2) NOT NULL DEFAULT 5000.00,
        invite_code VARCHAR(20) NOT NULL UNIQUE,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE TABLE IF NOT EXISTS household_members (
        member_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        group_id INT UNSIGNED NOT NULL,
        user_id INT UNSIGNED NOT NULL,
        member_role ENUM('owner','member') NOT NULL DEFAULT 'member',
        joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_group_user (group_id, user_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE TABLE IF NOT EXISTS household_lists (
        list_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        group_id INT UNSIGNED NOT NULL,
        name VARCHAR(120) NOT NULL,
        recurrence ENUM('none','weekly','monthly') NOT NULL DEFAULT 'weekly',
        reminder_day VARCHAR(20) NULL,
        is_saved_basket TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_group (group_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE TABLE IF NOT EXISTS household_list_items (
        list_item_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        list_id INT UNSIGNED NOT NULL,
        product_id INT UNSIGNED NOT NULL,
        store_id INT UNSIGNED NULL,
        quantity INT UNSIGNED NOT NULL DEFAULT 1,
        assigned_to INT UNSIGNED NULL,
        is_checked TINYINT(1) NOT NULL DEFAULT 0,
        notes VARCHAR(255) NULL,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_list (list_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    await addColumnIfMissing(conn, 'users', 'cloudinary_public_id', 'VARCHAR(255) NULL');
    await addColumnIfMissing(conn, 'orders', 'cancellation_reason', 'TEXT NULL');
    await addColumnIfMissing(conn, 'store_reviews', 'cleanliness_rating', 'TINYINT NULL');
    await addColumnIfMissing(conn, 'store_reviews', 'availability_rating', 'TINYINT NULL');
    await addColumnIfMissing(conn, 'store_reviews', 'service_rating', 'TINYINT NULL');
    await addColumnIfMissing(conn, 'store_reviews', 'comment', 'TEXT NULL');

    await conn.query(
      "ALTER TABLE stores MODIFY COLUMN approval_status ENUM('pending','approved','rejected','suspended') NOT NULL DEFAULT 'pending'"
    );

    // Expand orders ENUMs safely (keep old values during migration, update rows, then normalize)
    await conn.query(
      "ALTER TABLE orders MODIFY COLUMN fulfillment_type ENUM('delivery','pickup','curbside','home_delivery','self_pickup') NOT NULL DEFAULT 'home_delivery'"
    );
    await conn.query("UPDATE orders SET fulfillment_type = 'home_delivery' WHERE fulfillment_type = 'delivery'");
    await conn.query("UPDATE orders SET fulfillment_type = 'self_pickup' WHERE fulfillment_type IN ('pickup','curbside')");
    await conn.query(
      "ALTER TABLE orders MODIFY COLUMN fulfillment_type ENUM('home_delivery','self_pickup') NOT NULL DEFAULT 'home_delivery'"
    );

    await conn.query(
      "ALTER TABLE orders MODIFY COLUMN delivery_management_type ENUM('platform','self','quickbasket','shopkeeper','self_pickup') NOT NULL DEFAULT 'quickbasket'"
    );
    await conn.query("UPDATE orders SET delivery_management_type = 'quickbasket' WHERE delivery_management_type = 'platform'");
    await conn.query("UPDATE orders SET delivery_management_type = 'shopkeeper' WHERE delivery_management_type = 'self'");
    await conn.query(
      "ALTER TABLE orders MODIFY COLUMN delivery_management_type ENUM('quickbasket','shopkeeper','self_pickup') NOT NULL DEFAULT 'quickbasket'"
    );

    await conn.query(
      "ALTER TABLE orders MODIFY COLUMN order_status ENUM('placed','confirmed','preparing','ready','assigned','picked_up','out_for_delivery','delivered','cancelled','refund_requested','refunded') NOT NULL DEFAULT 'placed'"
    );

    await conn.query(
      "ALTER TABLE orders MODIFY COLUMN payment_status ENUM('pending','pending_cod','completed','paid','failed','refund_initiated','refunded') NOT NULL DEFAULT 'pending'"
    );
    await conn.query("UPDATE orders SET payment_status = 'paid' WHERE payment_status = 'completed'");
    await conn.query(
      "ALTER TABLE orders MODIFY COLUMN payment_status ENUM('pending','pending_cod','paid','failed','refund_initiated','refunded') NOT NULL DEFAULT 'pending'"
    );

    // Ensure store_reviews.order_id works with existing rows if null
    await conn.query('ALTER TABLE store_reviews MODIFY COLUMN order_id INT UNSIGNED NULL');

    console.log('3. Seeding reference data & demo accounts...');
    // Cities
    await conn.query(`
      INSERT IGNORE INTO cities (city_name, state, country, status) VALUES
        ('Hyderabad', 'Telangana', 'India', 'active'),
        ('Bengaluru', 'Karnataka', 'India', 'inactive'),
        ('Mumbai', 'Maharashtra', 'India', 'inactive')
    `);

    const [[hydCity]] = await conn.query("SELECT city_id FROM cities WHERE city_name = 'Hyderabad' LIMIT 1");
    const cityId = hydCity.city_id;

    const [[{ areaCount }]] = await conn.query('SELECT COUNT(*) AS areaCount FROM service_areas');
    if (areaCount === 0) {
      await conn.query(
        `INSERT INTO service_areas (city_id, area_name, pincode, service_radius_km, status) VALUES
          (?, 'Banjara Hills', '500034', 5.00, 'active'),
          (?, 'Jubilee Hills', '500033', 5.00, 'active'),
          (?, 'Madhapur', '500081', 5.00, 'active'),
          (?, 'Gachibowli', '500032', 5.00, 'active'),
          (?, 'Kondapur', '500084', 5.00, 'active')`,
        [cityId, cityId, cityId, cityId, cityId]
      );
    }

    // Seed demo accounts (password: Password@123) if missing
    const demoHash = await bcrypt.hash('Password@123', 10);
    const demoUsers = [
      ['Super Admin', 'admin@quickbasket.in', demoHash, 'admin'],
      ['Ravi Kumar', 'ravi@quickbasket.in', demoHash, 'shopkeeper'],
      ['Sunita Reddy', 'sunita@quickbasket.in', demoHash, 'shopkeeper'],
      ['Priya Sharma', 'priya@quickbasket.in', demoHash, 'customer'],
      ['Delivery One', 'delivery1@quickbasket.in', demoHash, 'delivery_partner'],
    ];

    for (const [name, email, hash, role] of demoUsers) {
      await conn.query(
        `INSERT IGNORE INTO users (name, email, password_hash, role, auth_provider, status, email_verified)
         VALUES (?, ?, ?, ?, 'email', 'active', 1)`,
        [name, email, hash, role]
      );
    }

    // Backfill role profile rows for ALL users
    const [allUsers] = await conn.query('SELECT user_id, role FROM users');
    for (const u of allUsers) {
      if (u.role === 'customer') {
        await conn.query('INSERT IGNORE INTO customer_profiles (user_id, default_city_id) VALUES (?, ?)', [u.user_id, cityId]);
      } else if (u.role === 'shopkeeper') {
        await conn.query("INSERT IGNORE INTO shopkeeper_profiles (user_id, verification_status) VALUES (?, 'verified')", [u.user_id]);
      } else if (u.role === 'delivery_partner') {
        await conn.query(
          "INSERT IGNORE INTO delivery_partner_profiles (user_id, approval_status, availability_status, city_id) VALUES (?, 'approved', 'offline', ?)",
          [u.user_id, cityId]
        );
      }
    }

    // Categories (11 matching CategoryCard.jsx)
    const categories = [
      ['Vegetables', 'vegetables', 1, '/images/categories/vegetables.svg'],
      ['Fruits', 'fruits', 2, '/images/categories/fruits.jpg'],
      ['Dairy Products', 'dairy', 3, '/images/categories/dairy.svg'],
      ['Bakery', 'bakery', 4, '/images/categories/bakery.svg'],
      ['Rice & Grains', 'rice-grains', 5, '/images/categories/rice-grains.svg'],
      ['Snacks', 'snacks', 6, '/images/categories/snacks.svg'],
      ['Beverages', 'beverages', 7, '/images/categories/beverages.jpg'],
      ['Personal Care', 'personal-care', 8, '/images/categories/personal-care.jpg'],
      ['Household Essentials', 'household', 9, '/images/categories/household.svg'],
      ['Frozen Foods', 'frozen-foods', 10, '/images/categories/frozen-foods.svg'],
      ['Spices & Masalas', 'spices-masalas', 11, '/images/categories/spices-masalas.svg'],
    ];
    for (const [name, slug, order, iconUrl] of categories) {
      await conn.query(
        `INSERT INTO categories (name, slug, icon_url, display_order, is_active) VALUES (?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE name = VALUES(name), icon_url = VALUES(icon_url), display_order = VALUES(display_order), is_active = 1`,
        [name, slug, iconUrl, order]
      );
    }

    const [catRows] = await conn.query('SELECT category_id, slug FROM categories');
    const catBySlug = Object.fromEntries(catRows.map((c) => [c.slug, c.category_id]));

    // Stores for seeded shopkeepers
    const [[ravi]] = await conn.query("SELECT user_id FROM users WHERE email = 'ravi@quickbasket.in'");
    const [[sunita]] = await conn.query("SELECT user_id FROM users WHERE email = 'sunita@quickbasket.in'");
    const seedStores = [
      [
        ravi.user_id,
        'Ravi Fresh Groceries',
        'Your one-stop shop for fresh vegetables, fruits and daily essentials in Banjara Hills.',
        'Plot 12, Road 3, Banjara Hills',
        '500034',
        17.4126,
        78.4484,
        '040-23456781',
        4.3,
        42,
      ],
      [
        sunita.user_id,
        'Sunita Super Mart',
        'Premium groceries and organic produce sourced fresh every morning.',
        '8-2-120, Jubilee Hills, Road 44',
        '500033',
        17.4319,
        78.4068,
        '040-23456782',
        4.6,
        87,
      ],
    ];
    for (const s of seedStores) {
      const [existing] = await conn.query('SELECT store_id FROM stores WHERE owner_user_id = ? LIMIT 1', [s[0]]);
      if (existing.length === 0) {
        await conn.query(
          `INSERT INTO stores
            (owner_user_id, city_id, store_name, description, address_line, pincode, latitude, longitude, phone,
             opens_at, closes_at, delivery_radius_km, delivery_enabled, pickup_enabled, approval_status, is_active, avg_rating, review_count)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '07:00:00', '22:00:00', 5.00, 1, 1, 'approved', 1, ?, ?)`,
          [s[0], cityId, s[1], s[2], s[3], s[4], s[5], s[6], s[7], s[8], s[9]]
        );
      }
    }

    // Assign store images by store name
    const storeImages = {
      'Fresh Mart': '/images/stores/fresh-mart.jpg',
      'Ravi Fresh Groceries': '/images/stores/ravi-fresh-groceries.jpg',
      'Sunita Super Mart': '/images/stores/sunita-super-mart.jpg',
    };
    for (const [storeName, logoUrl] of Object.entries(storeImages)) {
      await conn.query('UPDATE stores SET store_logo_url = ? WHERE store_name = ?', [logoUrl, storeName]);
    }

    // Seed products across categories if missing
    const seedProducts = [
      ['vegetables', 'Tomatoes', null, 'kg', 'Fresh red tomatoes'],
      ['vegetables', 'Onions', null, 'kg', 'Medium-sized onions'],
      ['vegetables', 'Potatoes', null, 'kg', 'Premium quality potatoes'],
      ['vegetables', 'Spinach', null, 'bunch', 'Fresh green spinach'],
      ['dairy', 'Full Cream Milk', 'Amul', '500ml', 'Amul full cream milk pouch'],
      ['dairy', 'Curd', 'Amul', '400g', 'Amul fresh curd'],
      ['dairy', 'Paneer', 'Mother Dairy', '200g', 'Fresh paneer block'],
      ['bakery', 'Whole Wheat Bread', 'Britannia', '400g', 'Britannia whole wheat bread loaf'],
      ['rice-grains', 'Basmati Rice', 'India Gate', '5kg', 'India Gate classic basmati rice'],
      ['rice-grains', 'Toor Dal', 'Tata Sampann', '1kg', 'Split yellow lentils'],
      ['snacks', 'Lays Classic Salted', 'Lays', '52g', 'Classic salted potato chips'],
      ['beverages', 'Mineral Water', 'Bisleri', '1L', 'Bisleri mineral water bottle'],
      ['spices-masalas', 'Red Chilli Powder', 'Everest', '100g', 'Everest red chilli powder'],
    ];
    for (const [slug, name, brand, unit, desc] of seedProducts) {
      const [exists] = await conn.query('SELECT product_id FROM products WHERE name = ? LIMIT 1', [name]);
      if (exists.length === 0 && catBySlug[slug]) {
        await conn.query(
          'INSERT INTO products (category_id, name, brand, unit, description, is_active) VALUES (?, ?, ?, ?, ?, 1)',
          [catBySlug[slug], name, brand, unit, desc]
        );
      }
    }

    const productImages = {
      Apple: '/images/products/apple.svg',
      Banana: '/images/products/banana.svg',
      Orange: '/images/products/orange.svg',
      Tomatoes: '/images/products/tomatoes.svg',
      Onions: '/images/products/onions.svg',
      Potatoes: '/images/products/potatoes.svg',
      Spinach: '/images/products/spinach.svg',
      'Full Cream Milk': '/images/products/full-cream-milk.svg',
      Curd: '/images/products/curd.svg',
      Paneer: '/images/products/paneer.svg',
      'Whole Wheat Bread': '/images/products/whole-wheat-bread.svg',
      'Basmati Rice': '/images/products/basmati-rice.svg',
      'Toor Dal': '/images/products/toor-dal.svg',
      'Lays Classic Salted': '/images/products/lays-classic-salted.svg',
      'Mineral Water': '/images/products/mineral-water.svg',
      'Red Chilli Powder': '/images/products/red-chilli-powder.svg',
    };
    for (const [prodName, imgUrl] of Object.entries(productImages)) {
      await conn.query('UPDATE products SET image_url = ? WHERE name = ?', [imgUrl, prodName]);
    }

    // Ensure every approved store has inventory items so homepage & store detail look great
    const [approvedStores] = await conn.query("SELECT store_id FROM stores WHERE approval_status = 'approved'");
    const [allProducts] = await conn.query('SELECT product_id, name, unit FROM products');
    const priceMap = {
      Apple: 160,
      Banana: 50,
      Orange: 80,
      Tomatoes: 40,
      Onions: 35,
      Potatoes: 30,
      Spinach: 20,
      'Full Cream Milk': 28,
      Curd: 45,
      Paneer: 100,
      'Whole Wheat Bread': 42,
      'Basmati Rice': 310,
      'Toor Dal': 130,
      'Lays Classic Salted': 20,
      'Mineral Water': 20,
      'Red Chilli Powder': 65,
    };
    for (const st of approvedStores) {
      for (const p of allProducts) {
        const price = priceMap[p.name] || 50;
        await conn.query(
          `INSERT IGNORE INTO store_inventory (store_id, product_id, price, quantity_available, unit_label, availability_status, is_listed)
           VALUES (?, ?, ?, 30, ?, 'in_stock', 1)`,
          [st.store_id, p.product_id, price, p.unit]
        );
      }
    }

    // Seed default platform coupons idempotently
    await conn.query(
      `INSERT IGNORE INTO coupons (code, discount_type, discount_value, min_order_amount, max_discount, usage_limit, is_active)
       VALUES
         ('WELCOME50', 'fixed', 50, 199, 50, 1000, 1),
         ('FRESH10', 'percentage', 10, 100, 75, 1000, 1)`
    );

    // Seed category-specific return policies idempotently
    await conn.query(
      `INSERT IGNORE INTO return_policies
        (category_slug, policy_name, return_window_hours, exchange_allowed, refund_allowed, requires_photo, food_safety_quarantine, description)
       VALUES
         ('vegetables', 'Fresh Produce Quality Guarantee', 12, 1, 1, 1, 1, 'Quality, damage, or weight issues for fresh vegetables must be reported within 12 hours of delivery. Returned perishables are quarantined and never resold.'),
         ('fruits', 'Fresh Fruits Quality Guarantee', 12, 1, 1, 1, 1, 'Spoiled or damaged fruits are eligible for instant review or replacement within 12 hours with photo proof.'),
         ('dairy', 'Dairy Safety Policy', 6, 1, 1, 1, 1, 'Dairy items follow strict cold-chain safety. Spoiled, leaked, or expired items must be reported within 6 hours and are strictly quarantined.'),
         ('bakery', 'Bakery Freshness Policy', 12, 1, 1, 1, 1, 'Damaged or stale bakery items qualify for refund or exchange within 12 hours of delivery.'),
         ('rice-grains', 'Packaged Staples Policy', 48, 1, 1, 1, 0, 'Unopened, damaged, or wrong packaged grains may be returned or exchanged within 48 hours.'),
         ('snacks', 'Packaged Snacks Policy', 48, 1, 1, 1, 0, 'Damaged seal, wrong item, or near/past-expiry snacks eligible within 48 hours.'),
         ('beverages', 'Beverages Policy', 48, 1, 1, 1, 0, 'Leaking, damaged, or wrong beverages eligible for replacement or refund within 48 hours.'),
         ('household', 'Household Non-Perishables Policy', 168, 1, 1, 0, 0, 'Unused household products eligible for 7-day (168h) return or exchange.'),
         ('personal-care', 'Personal Care Policy', 168, 1, 1, 1, 0, 'Unopened/damaged personal care items eligible within 7 days (168h).'),
         ('default', 'Standard Grocery Safety Policy', 24, 1, 1, 1, 1, 'Wrong, missing, damaged, or expired items are eligible for resolution within 24 hours.')`
    );

    // Seed truthful storage instructions and basic ingredients for Freshness Passport
    const productMeta = {
      'Full Cream Milk': ['Pasteurized standardized toned/full-cream milk', 'Keep refrigerated at 2°C – 4°C. Consume within 24h after opening.'],
      'Curd': ['Pasteurized milk, active lactic cultures', 'Refrigerate at 2°C – 6°C. Do not freeze.'],
      'Paneer': ['Cow/Buffalo milk solids, citric acid', 'Keep refrigerated at 0°C – 4°C in original pack.'],
      'Whole Wheat Bread': ['Whole wheat flour, yeast, salt, vegetable oil', 'Store in cool dry place away from direct sunlight.'],
      'Tomatoes': ['Fresh farm-harvested tomatoes', 'Store in cool ventilated basket or crisper drawer.'],
      'Onions': ['Fresh red/pink onions', 'Store in a cool, dry, well-ventilated dark place.'],
      'Potatoes': ['Fresh table potatoes', 'Store in cool dry dark place; avoid refrigeration.'],
      'Spinach': ['Fresh green spinach leaves', 'Wash thoroughly before cooking. Refrigerate wrapped in paper towel.'],
      'Apple': ['Fresh Shimla/Royal Gala apples', 'Refrigerate crisp; wash before eating.'],
      'Banana': ['Fresh ripe bananas', 'Keep at room temperature away from direct sun.'],
      'Orange': ['Fresh sweet oranges', 'Store in cool dry place or refrigerate up to 7 days.'],
      'Basmati Rice': ['Aged extra-long grain basmati rice', 'Store in airtight container in a dry, pest-free place.'],
      'Toor Dal': ['Unpolished split pigeon peas', 'Store in airtight dry jar away from moisture.'],
    };
    for (const [pName, [ingr, storage]] of Object.entries(productMeta)) {
      await conn.query(
        'UPDATE products SET ingredients = COALESCE(ingredients, ?), storage_instructions = COALESCE(storage_instructions, ?) WHERE name = ?',
        [ingr, storage, pName]
      );
    }

    // Seed sample tracked batches for dairy/produce if inventory_batches is empty so Freshness Passport & Zero-Waste deals have real DB records
    const [[{ batchCnt }]] = await conn.query('SELECT COUNT(*) AS batchCnt FROM inventory_batches');
    if (batchCnt === 0) {
      const [sampleInv] = await conn.query(
        `SELECT si.inventory_id, si.store_id, si.product_id, si.price, p.name
         FROM store_inventory si
         JOIN products p ON p.product_id = si.product_id
         WHERE si.store_id IN (SELECT store_id FROM stores WHERE approval_status = 'approved')
         LIMIT 8`
      );
      for (let i = 0; i < sampleInv.length; i++) {
        const sInv = sampleInv[i];
        const daysAhead = i < 2 ? 4 : i < 4 ? 12 : 45; // Mix of near-expiry (4d), check-recommended (12d), and fresh (45d)
        const discountPct = daysAhead <= 5 ? 20 : 0;
        await conn.query(
          `INSERT INTO inventory_batches
            (store_id, inventory_id, product_id, batch_number, mfg_date, expiry_date, purchase_price, selling_price, received_qty, available_qty, supplier_name, status, last_verified_at, near_expiry_discount_pct, discount_approved)
           VALUES (?, ?, ?, ?, DATE_SUB(CURDATE(), INTERVAL 2 DAY), DATE_ADD(CURDATE(), INTERVAL ? DAY), ?, ?, 25, 25, 'Local Verified Farms Co.', ?, NOW(), ?, ?)`,
          [
            sInv.store_id,
            sInv.inventory_id,
            sInv.product_id,
            `QB-${sInv.store_id}${sInv.product_id}-A`,
            daysAhead,
            Math.max(10, Number(sInv.price) * 0.78),
            sInv.price,
            daysAhead <= 7 ? 'critical' : daysAhead <= 30 ? 'expiring_soon' : 'fresh',
            discountPct,
            discountPct > 0 ? 1 : 0,
          ]
        );
      }
    }

    const [tables] = await conn.query('SHOW TABLES');
    console.log(`\n✅ Sync complete! Total tables: ${tables.length}`);
  } finally {
    await conn.end();
  }
}

syncDatabase().catch((err) => {
  console.error('❌ Schema sync failed:', err);
  process.exit(1);
});
