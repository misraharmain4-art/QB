/**
 * Test MySQL Connection
 * Verifies your MySQL credentials work before running the app
 */

require('dotenv').config();
const mysql = require('mysql2/promise');

async function testConnection() {
  console.log('\n🔍 Testing MySQL Connection...\n');
  console.log('Configuration:');
  console.log(`  Host: ${process.env.DB_HOST || '127.0.0.1'}`);
  console.log(`  Port: ${process.env.DB_PORT || '3306'}`);
  console.log(`  User: ${process.env.DB_USER || 'root'}`);
  console.log(`  Database: ${process.env.DB_NAME || 'quickbasket'}`);
  console.log(`  Password: ${process.env.DB_PASSWORD ? '***' : '(empty)'}\n`);

  try {
    // Test 1: Connect to MySQL server (without specific database)
    const conn1 = await mysql.createConnection({
      host: process.env.DB_HOST || '127.0.0.1',
      port: parseInt(process.env.DB_PORT || '3306', 10),
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      allowPublicKeyRetrieval: true
    });
    
    console.log('✓ Successfully connected to MySQL server');
    
    // Test 2: Check if database exists
    const [databases] = await conn1.query(
      "SELECT SCHEMA_NAME FROM INFORMATION_SCHEMA.SCHEMATA WHERE SCHEMA_NAME = ?",
      [process.env.DB_NAME || 'quickbasket']
    );
    
    if (databases.length > 0) {
      console.log(`✓ Database '${process.env.DB_NAME}' exists`);
    } else {
      console.log(`✗ Database '${process.env.DB_NAME}' does not exist`);
      console.log('  Create it in MySQL Workbench or run:');
      console.log(`  CREATE DATABASE ${process.env.DB_NAME};`);
      await conn1.end();
      process.exit(1);
    }
    
    await conn1.end();
    
    // Test 3: Connect to specific database
    const conn2 = await mysql.createConnection({
      host: process.env.DB_HOST || '127.0.0.1',
      port: parseInt(process.env.DB_PORT || '3306', 10),
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'quickbasket',
      allowPublicKeyRetrieval: true
    });
    
    console.log(`✓ Successfully connected to '${process.env.DB_NAME}' database`);
    
    // Test 4: Check tables
    const [tables] = await conn2.query('SHOW TABLES');
    console.log(`✓ Found ${tables.length} tables in database`);
    
    if (tables.length === 0) {
      console.log('\n⚠️  No tables found. Run: npm run setup-db');
    } else {
      console.log('\n📊 Existing tables:');
      tables.forEach((row, idx) => {
        const tableName = Object.values(row)[0];
        console.log(`  ${idx + 1}. ${tableName}`);
      });
      
      // Test 5: Check if we can query users table
      try {
        const [users] = await conn2.query('SELECT COUNT(*) as count FROM users');
        console.log(`\n✓ Can query database: ${users[0].count} users found`);
      } catch (err) {
        console.log('\n⚠️  Tables exist but queries may fail:', err.message);
      }
    }
    
    await conn2.end();
    
    console.log('\n✅ All MySQL connection tests passed!\n');
    console.log('Your backend is ready to connect to MySQL.');
    console.log('Start the backend with: npm run dev\n');
    
  } catch (error) {
    console.error('\n❌ Connection failed:', error.message);
    
    if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.log('\n💡 Solution: Your MySQL password is incorrect');
      console.log('   Edit backend/.env and set:');
      console.log('   DB_PASSWORD=your_actual_password');
    } else if (error.code === 'ECONNREFUSED') {
      console.log('\n💡 Solution: MySQL server is not running');
      console.log('   Start MySQL service:');
      console.log('   net start MySQL80');
    } else if (error.code === 'ER_BAD_DB_ERROR') {
      console.log('\n💡 Solution: Database does not exist');
      console.log('   Create it in MySQL Workbench:');
      console.log(`   CREATE DATABASE ${process.env.DB_NAME || 'quickbasket'};`);
    } else {
      console.log('\n💡 Check your .env file configuration');
      console.log('   Required settings:');
      console.log('   DB_HOST=127.0.0.1');
      console.log('   DB_PORT=3306');
      console.log('   DB_NAME=quickbasket');
      console.log('   DB_USER=root');
      console.log('   DB_PASSWORD=your_password');
    }
    console.log();
    process.exit(1);
  }
}

testConnection();
