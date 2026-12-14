require('dotenv').config();
const mysql = require('mysql2/promise');

async function test() {
  try {
    const conn = await mysql.createConnection({
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME
    });
    
    console.log('✓ MySQL Connected');
    
    const [tables] = await conn.query('SHOW TABLES');
    console.log(`✓ Found ${tables.length} tables`);
    
    const [users] = await conn.query('SELECT COUNT(*) as count FROM users');
    console.log(`✓ Users in database: ${users[0].count}`);
    
    // Try to insert a user
    const bcrypt = require('bcryptjs');
    const passwordHash = await bcrypt.hash('password123', 12);
    
    const [result] = await conn.execute(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      ['Test User', 'test@example.com', passwordHash, 'customer']
    );
    
    console.log(`✓ User created with ID: ${result.insertId}`);
    
    const [newUsers] = await conn.query('SELECT user_id, name, email, role FROM users');
    console.log('✓ All users:', newUsers);
    
    await conn.end();
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

test();
