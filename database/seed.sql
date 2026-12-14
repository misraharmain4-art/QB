-- =============================================================================
-- QuickBasket – Seed Data for Development
-- Version 1.0 | Phase 1
-- Run AFTER schema.sql:  mysql -u root -p quickbasket_db < seed.sql
-- =============================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- =============================================================================
-- CITIES & SERVICE AREAS
-- =============================================================================

INSERT INTO cities (city_name, state, country, status) VALUES
  ('Hyderabad', 'Telangana', 'India', 'active'),
  ('Bengaluru', 'Karnataka', 'India', 'inactive'),
  ('Mumbai',    'Maharashtra', 'India', 'inactive');

INSERT INTO service_areas (city_id, area_name, pincode, service_radius_km, status) VALUES
  (1, 'Banjara Hills',    '500034', 5.00, 'active'),
  (1, 'Jubilee Hills',    '500033', 5.00, 'active'),
  (1, 'Madhapur',        '500081', 5.00, 'active'),
  (1, 'Gachibowli',      '500032', 5.00, 'active'),
  (1, 'Kondapur',        '500084', 5.00, 'active'),
  (1, 'HITEC City',      '500081', 4.00, 'active'),
  (1, 'Kukatpally',      '500072', 5.00, 'active'),
  (1, 'Ameerpet',        '500016', 5.00, 'active');

-- =============================================================================
-- USERS
-- Passwords are bcrypt hash of "Password@123" (cost 12)
-- =============================================================================

INSERT INTO users (name, email, password_hash, role, auth_provider, status, email_verified) VALUES
  ('Super Admin',         'admin@quickbasket.in',       '$2b$12$tGpVH9aZ7hHjB1cK8uML3OvDY.xN5P2kQ9fJmR0wSbEeYLgU4iCXa', 'admin',            'email', 'active', 1),
  ('Ravi Kumar',          'ravi@quickbasket.in',        '$2b$12$tGpVH9aZ7hHjB1cK8uML3OvDY.xN5P2kQ9fJmR0wSbEeYLgU4iCXa', 'shopkeeper',       'email', 'active', 1),
  ('Sunita Reddy',        'sunita@quickbasket.in',      '$2b$12$tGpVH9aZ7hHjB1cK8uML3OvDY.xN5P2kQ9fJmR0wSbEeYLgU4iCXa', 'shopkeeper',       'email', 'active', 1),
  ('Arjun Singh',         'arjun@quickbasket.in',       '$2b$12$tGpVH9aZ7hHjB1cK8uML3OvDY.xN5P2kQ9fJmR0wSbEeYLgU4iCXa', 'shopkeeper',       'email', 'active', 1),
  ('Priya Sharma',        'priya@quickbasket.in',       '$2b$12$tGpVH9aZ7hHjB1cK8uML3OvDY.xN5P2kQ9fJmR0wSbEeYLgU4iCXa', 'customer',         'email', 'active', 1),
  ('Karthik Nair',        'karthik@quickbasket.in',     '$2b$12$tGpVH9aZ7hHjB1cK8uML3OvDY.xN5P2kQ9fJmR0wSbEeYLgU4iCXa', 'customer',         'email', 'active', 1),
  ('Meera Joshi',         'meera@quickbasket.in',       '$2b$12$tGpVH9aZ7hHjB1cK8uML3OvDY.xN5P2kQ9fJmR0wSbEeYLgU4iCXa', 'customer',         'email', 'active', 1),
  ('Delivery One',        'delivery1@quickbasket.in',   '$2b$12$tGpVH9aZ7hHjB1cK8uML3OvDY.xN5P2kQ9fJmR0wSbEeYLgU4iCXa', 'delivery_partner', 'email', 'active', 1),
  ('Delivery Two',        'delivery2@quickbasket.in',   '$2b$12$tGpVH9aZ7hHjB1cK8uML3OvDY.xN5P2kQ9fJmR0wSbEeYLgU4iCXa', 'delivery_partner', 'email', 'active', 1);

-- Role profiles
INSERT INTO customer_profiles (user_id, phone, default_city_id) VALUES
  (5, '9100000005', 1),
  (6, '9100000006', 1),
  (7, '9100000007', 1);

INSERT INTO shopkeeper_profiles (user_id, phone, business_name, verification_status) VALUES
  (2, '9100000002', 'Ravi Enterprises',   'verified'),
  (3, '9100000003', 'Sunita Supermarket', 'verified'),
  (4, '9100000004', 'Arjun Fresh Mart',   'verified');

INSERT INTO delivery_partner_profiles (user_id, phone, vehicle_type, vehicle_number, approval_status, availability_status, city_id) VALUES
  (8, '9100000008', 'motorcycle', 'TS09AB1234', 'approved', 'offline', 1),
  (9, '9100000009', 'motorcycle', 'TS09CD5678', 'approved', 'offline', 1);

-- =============================================================================
-- STORES  (Hyderabad – approved)
-- =============================================================================

INSERT INTO stores
  (owner_user_id, city_id, area_id, store_name, description, address_line,
   pincode, latitude, longitude, phone, opens_at, closes_at,
   delivery_radius_km, delivery_enabled, pickup_enabled, approval_status,
   is_active, avg_rating, review_count)
VALUES
  (2, 1, 1,
   'Ravi Fresh Groceries',
   'Your one-stop shop for fresh vegetables, fruits and daily essentials in Banjara Hills.',
   'Plot 12, Road 3, Banjara Hills',
   '500034', 17.4126, 78.4484, '040-23456781',
   '07:00:00', '22:00:00', 5.00, 1, 1, 'approved', 1, 4.3, 42),

  (3, 1, 2,
   'Sunita Super Mart',
   'Premium groceries and organic produce sourced fresh every morning.',
   '8-2-120, Jubilee Hills, Road 44',
   '500033', 17.4319, 78.4068, '040-23456782',
   '08:00:00', '21:00:00', 4.00, 1, 1, 'approved', 1, 4.6, 87),

  (4, 1, 3,
   'Arjun Kirana Store',
   'Traditional kirana store with competitive prices and home delivery.',
   '2nd Floor, Madhapur Main Road',
   '500081', 17.4486, 78.3908, '040-23456783',
   '06:30:00', '23:00:00', 6.00, 1, 1, 'approved', 1, 4.1, 29);

-- =============================================================================
-- CATEGORIES
-- =============================================================================

INSERT INTO categories (name, slug, display_order, is_active) VALUES
  ('Vegetables',           'vegetables',          1,  1),
  ('Fruits',               'fruits',              2,  1),
  ('Dairy Products',       'dairy',               3,  1),
  ('Bakery',               'bakery',              4,  1),
  ('Rice & Grains',        'rice-grains',         5,  1),
  ('Snacks',               'snacks',              6,  1),
  ('Beverages',            'beverages',           7,  1),
  ('Personal Care',        'personal-care',       8,  1),
  ('Household Essentials', 'household',           9,  1),
  ('Frozen Foods',         'frozen-foods',        10, 1),
  ('Spices & Masalas',     'spices-masalas',      11, 1);

-- =============================================================================
-- PRODUCTS (platform-level catalogue)
-- =============================================================================

-- Vegetables (category 1)
INSERT INTO products (category_id, name, brand, unit, description) VALUES
  (1, 'Tomatoes',          NULL,       'kg',   'Fresh red tomatoes'),
  (1, 'Onions',            NULL,       'kg',   'Medium-sized onions'),
  (1, 'Potatoes',          NULL,       'kg',   'Premium quality potatoes'),
  (1, 'Spinach',           NULL,       'bunch','Fresh green spinach'),
  (1, 'Capsicum',          NULL,       'kg',   'Colourful capsicum mix'),
  (1, 'Brinjal',           NULL,       'kg',   'Fresh purple brinjal'),
  (1, 'Cauliflower',       NULL,       'piece','Medium cauliflower head'),
-- Fruits (category 2)
  (2, 'Bananas',           NULL,       'dozen','Fresh yellow bananas'),
  (2, 'Apples',            'Himachali','kg',   'Crisp red apples from Himachal'),
  (2, 'Oranges',           NULL,       'kg',   'Juicy navel oranges'),
  (2, 'Mangoes',           'Alphonso', 'kg',   'Premium Alphonso mangoes'),
  (2, 'Grapes',            NULL,       'kg',   'Seedless green grapes'),
-- Dairy (category 3)
  (3, 'Full Cream Milk',   'Amul',     '500ml','Amul full cream milk pouch'),
  (3, 'Curd',              'Amul',     '400g', 'Amul fresh curd'),
  (3, 'Paneer',            'Mother Dairy','200g','Fresh paneer block'),
  (3, 'Butter',            'Amul',     '100g', 'Amul salted butter'),
  (3, 'Cheese Slices',     'Amul',     '200g', 'Processed cheese slices'),
-- Bakery (category 4)
  (4, 'Whole Wheat Bread', 'Britannia','400g', 'Britannia whole wheat bread loaf'),
  (4, 'White Bread',       'Harvest Gold','400g','Harvest Gold white sandwich bread'),
  (4, 'Cream Biscuits',    'Oreo',     '300g', 'Chocolate cream biscuits'),
-- Rice & Grains (category 5)
  (5, 'Basmati Rice',      'India Gate','5kg', 'India Gate classic basmati rice'),
  (5, 'Toor Dal',          'Tata Sampann','1kg','Split yellow lentils'),
  (5, 'Chana Dal',         NULL,       '1kg',  'Bengal gram split dal'),
  (5, 'Wheat Flour (Atta)','Aashirvaad','5kg', 'Aashirvaad whole wheat atta'),
-- Snacks (category 6)
  (6, 'Lays Classic Salted','Lays',    '52g',  'Classic salted potato chips'),
  (6, 'Kurkure Masala',    'Kurkure',  '90g',  'Spicy puffed corn snack'),
  (6, 'Biscuits Glucose',  'Parle-G',  '250g', 'Parle-G glucose biscuits'),
-- Beverages (category 7)
  (7, 'Mineral Water',     'Bisleri',  '1L',   'Bisleri mineral water bottle'),
  (7, 'Mango Juice',       'Maaza',    '600ml','Maaza mango drink bottle'),
  (7, 'Lassi',             'Amul',     '200ml','Amul mango lassi'),
-- Spices (category 11)
  (11,'Red Chilli Powder', 'Everest',  '100g', 'Everest red chilli powder'),
  (11,'Turmeric Powder',   'Everest',  '100g', 'Everest turmeric powder'),
  (11,'Garam Masala',      'MDH',      '100g', 'MDH garam masala blend');

-- =============================================================================
-- STORE INVENTORY  (each store sets its own price & stock)
-- =============================================================================

-- Store 1 – Ravi Fresh Groceries (store_id = 1)
INSERT INTO store_inventory (store_id, product_id, price, quantity_available, unit_label, availability_status, is_listed) VALUES
  (1,  1,  40.00, 50,  '1 kg',      'in_stock',     1),  -- Tomatoes
  (1,  2,  35.00, 80,  '1 kg',      'in_stock',     1),  -- Onions
  (1,  3,  30.00, 60,  '1 kg',      'in_stock',     1),  -- Potatoes
  (1,  4,  20.00, 25,  'per bunch', 'in_stock',     1),  -- Spinach
  (1,  5,  60.00, 15,  '1 kg',      'low_stock',    1),  -- Capsicum
  (1,  8,  50.00, 30,  'per dozen', 'in_stock',     1),  -- Bananas
  (1,  9, 160.00, 20,  '1 kg',      'in_stock',     1),  -- Apples
  (1, 10,  80.00, 18,  '1 kg',      'in_stock',     1),  -- Oranges
  (1, 13,  28.00, 40,  '500 ml',    'in_stock',     1),  -- Milk
  (1, 14,  45.00, 20,  '400 g',     'in_stock',     1),  -- Curd
  (1, 15, 100.00,  4,  '200 g',     'low_stock',    1),  -- Paneer
  (1, 21, 310.00, 10,  '5 kg bag',  'in_stock',     1),  -- Basmati Rice
  (1, 22, 130.00, 22,  '1 kg pack', 'in_stock',     1),  -- Toor Dal
  (1, 24, 290.00, 8,   '5 kg bag',  'in_stock',     1),  -- Wheat Flour
  (1, 25,  20.00, 50,  '52 g pack', 'in_stock',     1),  -- Lays
  (1, 27,  10.00, 100, '250 g pack','in_stock',     1),  -- Parle-G
  (1, 28,  20.00, 60,  '1 L bottle','in_stock',     1),  -- Mineral Water
  (1, 31,  65.00, 30,  '100 g',     'in_stock',     1),  -- Red Chilli Powder
  (1, 32,  55.00, 35,  '100 g',     'in_stock',     1);  -- Turmeric

-- Store 2 – Sunita Super Mart (store_id = 2)
INSERT INTO store_inventory (store_id, product_id, price, quantity_available, unit_label, availability_status, is_listed) VALUES
  (2,  1,  38.00, 70,  '1 kg',      'in_stock',     1),
  (2,  2,  32.00, 90,  '1 kg',      'in_stock',     1),
  (2,  3,  28.00, 55,  '1 kg',      'in_stock',     1),
  (2,  4,  18.00, 40,  'per bunch', 'in_stock',     1),
  (2,  6,  45.00, 20,  '1 kg',      'in_stock',     1),  -- Brinjal
  (2,  7,  35.00,  2,  'per piece', 'low_stock',    1),  -- Cauliflower
  (2,  8,  48.00, 50,  'per dozen', 'in_stock',     1),
  (2,  9, 155.00, 25,  '1 kg',      'in_stock',     1),
  (2, 11, 250.00, 10,  '1 kg',      'in_stock',     1),  -- Mangoes
  (2, 12, 130.00, 15,  '1 kg',      'in_stock',     1),  -- Grapes
  (2, 13,  27.00, 60,  '500 ml',    'in_stock',     1),
  (2, 14,  44.00, 30,  '400 g',     'in_stock',     1),
  (2, 15,  98.00, 10,  '200 g',     'in_stock',     1),
  (2, 16,  55.00, 20,  '100 g',     'in_stock',     1),  -- Butter
  (2, 17, 110.00, 12,  '200 g',     'in_stock',     1),  -- Cheese
  (2, 18,  42.00, 25,  '400 g',     'in_stock',     1),  -- Whole Wheat Bread
  (2, 20,  38.00, 30,  '300 g',     'in_stock',     1),  -- Oreo
  (2, 21, 305.00, 15,  '5 kg bag',  'in_stock',     1),
  (2, 22, 128.00, 20,  '1 kg pack', 'in_stock',     1),
  (2, 24, 285.00, 12,  '5 kg bag',  'in_stock',     1),
  (2, 28,  19.00, 80,  '1 L bottle','in_stock',     1),
  (2, 29,  40.00, 35,  '600 ml',    'in_stock',     1),  -- Mango Juice
  (2, 30,  25.00, 25,  '200 ml',    'in_stock',     1),  -- Lassi
  (2, 31,  62.00, 40,  '100 g',     'in_stock',     1),
  (2, 32,  52.00, 45,  '100 g',     'in_stock',     1),
  (2, 33,  85.00, 20,  '100 g',     'in_stock',     1);  -- Garam Masala

-- Store 3 – Arjun Kirana Store (store_id = 3)
INSERT INTO store_inventory (store_id, product_id, price, quantity_available, unit_label, availability_status, is_listed) VALUES
  (3,  1,  42.00, 30,  '1 kg',      'in_stock',     1),
  (3,  2,  36.00, 50,  '1 kg',      'in_stock',     1),
  (3,  3,  31.00, 40,  '1 kg',      'in_stock',     1),
  (3,  8,  52.00, 20,  'per dozen', 'in_stock',     1),
  (3, 13,  29.00, 35,  '500 ml',    'in_stock',     1),
  (3, 18,  44.00, 10,  '400 g',     'in_stock',     1),  -- Bread
  (3, 19,  38.00, 15,  '400 g',     'in_stock',     1),  -- White Bread
  (3, 21, 315.00,  5,  '5 kg bag',  'low_stock',    1),
  (3, 22, 132.00, 18,  '1 kg pack', 'in_stock',     1),
  (3, 23, 100.00, 20,  '1 kg pack', 'in_stock',     1),  -- Chana Dal
  (3, 24, 292.00, 10,  '5 kg bag',  'in_stock',     1),
  (3, 25,  22.00, 60,  '52 g pack', 'in_stock',     1),
  (3, 26,  30.00, 40,  '90 g pack', 'in_stock',     1),  -- Kurkure
  (3, 27,  10.00, 120, '250 g pack','in_stock',     1),
  (3, 28,  20.00, 70,  '1 L bottle','in_stock',     1),
  (3, 31,  67.00, 25,  '100 g',     'in_stock',     1),
  (3, 32,  57.00, 28,  '100 g',     'in_stock',     1),
  (3, 33,  88.00, 15,  '100 g',     'in_stock',     1);

-- =============================================================================
-- SAMPLE CUSTOMER ADDRESSES
-- =============================================================================

INSERT INTO addresses (user_id, label, address_line1, city, state, pincode, latitude, longitude, is_default) VALUES
  (5, 'Home', 'Flat 302, Green Valley Apartments, Road 7, Banjara Hills', 'Hyderabad', 'Telangana', '500034', 17.4150, 78.4460, 1),
  (6, 'Home', 'H.No. 10-5-15, Jubilee Hills', 'Hyderabad', 'Telangana', '500033', 17.4330, 78.4080, 1),
  (7, 'Home', 'Block B, Madhapur Colony', 'Hyderabad', 'Telangana', '500081', 17.4500, 78.3900, 1);

SET FOREIGN_KEY_CHECKS = 1;

-- =============================================================================
-- VERIFICATION QUERIES (run to confirm seed data loaded correctly)
-- =============================================================================
-- SELECT COUNT(*) AS cities      FROM cities;           -- 3
-- SELECT COUNT(*) AS areas       FROM service_areas;    -- 8
-- SELECT COUNT(*) AS users       FROM users;            -- 9
-- SELECT COUNT(*) AS stores      FROM stores;           -- 3
-- SELECT COUNT(*) AS categories  FROM categories;       -- 11
-- SELECT COUNT(*) AS products    FROM products;         -- 33
-- SELECT COUNT(*) AS inventory   FROM store_inventory;  -- 60+
