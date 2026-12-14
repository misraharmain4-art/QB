require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

async function testFullFlow() {
  let conn;
  try {
    conn = await mysql.createConnection({
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME
    });
    
    console.log('✅ MySQL Connected\n');
    
    // 1. Create a city
    const [cityResult] = await conn.execute(
      'INSERT INTO cities (city_name, state, country) VALUES (?, ?, ?)',
      ['Hyderabad', 'Telangana', 'India']
    );
    console.log(`✓ City created (ID: ${cityResult.insertId})`);
    
    // 2. Create a shopkeeper
    const passwordHash = await bcrypt.hash('password123', 12);
    const [shopkeeperResult] = await conn.execute(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      ['Store Owner', 'owner@example.com', passwordHash, 'shopkeeper']
    );
    console.log(`✓ Shopkeeper created (ID: ${shopkeeperResult.insertId})`);
    
    // 3. Create a store
    const [storeResult] = await conn.execute(
      `INSERT INTO stores (owner_user_id, city_id, store_name, description, address_line, pincode, latitude, longitude, phone, approval_status) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved')`,
      [shopkeeperResult.insertId, cityResult.insertId, 'Fresh Mart', 'Your neighborhood grocery', '123 Main St, Hyderabad', '500001', 17.385044, 78.486671, '1234567890']
    );
    console.log(`✓ Store created (ID: ${storeResult.insertId})`);
    
    // 4. Create a category
    const [categoryResult] = await conn.execute(
      'INSERT INTO categories (name, slug, display_order) VALUES (?, ?, ?)',
      ['Fruits', 'fruits', 1]
    );
    console.log(`✓ Category created (ID: ${categoryResult.insertId})`);
    
    // 5. Create products
    const products = [
      ['Apple', 'Fresh', 'kg', 'Fresh red apples'],
      ['Banana', 'Fresh', 'dozen', 'Ripe yellow bananas'],
      ['Orange', 'Fresh', 'kg', 'Juicy oranges']
    ];
    
    for (const [name, brand, unit, desc] of products) {
      const [productResult] = await conn.execute(
        'INSERT INTO products (category_id, name, brand, unit, description) VALUES (?, ?, ?, ?, ?)',
        [categoryResult.insertId, name, brand, unit, desc]
      );
      
      // Add to store inventory
      await conn.execute(
        'INSERT INTO store_inventory (store_id, product_id, price, quantity_available, availability_status) VALUES (?, ?, ?, ?, ?)',
        [storeResult.insertId, productResult.insertId, 120.00 + Math.random() * 50, 50, 'in_stock']
      );
      
      console.log(`✓ Product "${name}" added to inventory`);
    }
    
    // 6. Create a customer address
    const [addressResult] = await conn.execute(
      'INSERT INTO addresses (user_id, address_type, address_line1, city, state, pincode) VALUES (?, ?, ?, ?, ?, ?)',
      [1, 'home', '456 Customer St', 'Hyderabad', 'Telangana', '500001']
    );
    console.log(`✓ Customer address created (ID: ${addressResult.insertId})`);
    
    // 7. Create a cart
    const [cartResult] = await conn.execute(
      'INSERT INTO carts (customer_id, store_id) VALUES (?, ?)',
      [1, storeResult.insertId]
    );
    console.log(`✓ Cart created (ID: ${cartResult.insertId})`);
    
    // 8. Add items to cart
    const [inventory] = await conn.query('SELECT inventory_id, price FROM store_inventory LIMIT 2');
    for (const item of inventory) {
      await conn.execute(
        'INSERT INTO cart_items (cart_id, inventory_id, quantity, unit_price_snapshot) VALUES (?, ?, ?, ?)',
        [cartResult.insertId, item.inventory_id, 2, item.price]
      );
      console.log(`✓ Item added to cart (Inventory ID: ${item.inventory_id})`);
    }
    
    // 9. Create an order
    const subtotal = inventory.reduce((sum, item) => sum + (item.price * 2), 0);
    const grandTotal = subtotal + 30 + (subtotal * 0.02);
    
    const [orderResult] = await conn.execute(
      `INSERT INTO orders (customer_id, store_id, city_id, delivery_address_id, fulfillment_type, order_status, payment_status, subtotal, delivery_fee, platform_fee, grand_total)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [1, storeResult.insertId, cityResult.insertId, addressResult.insertId, 'delivery', 'placed', 'pending', subtotal, 30, subtotal * 0.02, grandTotal]
    );
    console.log(`✓ Order created (ID: ${orderResult.insertId})`);
    
    // 10. Add order items
    const [products2] = await conn.query('SELECT inventory_id, product_id FROM store_inventory LIMIT 2');
    for (let i = 0; i < products2.length; i++) {
      await conn.execute(
        `INSERT INTO order_items (order_id, inventory_id, product_id, product_name_snapshot, unit_price_snapshot, quantity, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [orderResult.insertId, products2[i].inventory_id, products2[i].product_id, products[i][0], inventory[i].price, 2, inventory[i].price * 2]
      );
      console.log(`✓ Order item added (${products[i][0]})`);
    }
    
    console.log('\n📊 Database Summary:');
    const [userCount] = await conn.query('SELECT COUNT(*) as count FROM users');
    const [storeCount] = await conn.query('SELECT COUNT(*) as count FROM stores');
    const [productCount] = await conn.query('SELECT COUNT(*) as count FROM products');
    const [inventoryCount] = await conn.query('SELECT COUNT(*) as count FROM store_inventory');
    const [cartCount] = await conn.query('SELECT COUNT(*) as count FROM carts');
    const [orderCount] = await conn.query('SELECT COUNT(*) as count FROM orders');
    
    console.log(`- ${userCount[0].count} users`);
    console.log(`- ${storeCount[0].count} stores`);
    console.log(`- ${productCount[0].count} products`);
    console.log(`- ${inventoryCount[0].count} inventory items`);
    console.log(`- ${cartCount[0].count} carts`);
    console.log(`- ${orderCount[0].count} orders`);
    
    console.log('\n✅ Full flow test completed successfully!');
    
    await conn.end();
  } catch (error) {
    console.error('❌ Error:', error.message);
    if (conn) await conn.end();
    process.exit(1);
  }
}

testFullFlow();
