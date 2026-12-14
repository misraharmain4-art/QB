/**
 * Database setup script
 * Creates database and runs schema
 */

require('dotenv').config();
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

async function setupDatabase() {
  let connection;
  
  try {
    console.log('\n🔧 QuickBasket Database Setup\n');
    console.log('Configuration:');
    console.log(`  Host: ${process.env.DB_HOST || '127.0.0.1'}`);
    console.log(`  Port: ${process.env.DB_PORT || '3306'}`);
    console.log(`  Database: ${process.env.DB_NAME || 'quickbasket'}`);
    console.log(`  User: ${process.env.DB_USER || 'root'}\n`);

    // Connect without database
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || '127.0.0.1',
      port: parseInt(process.env.DB_PORT || '3306', 10),
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      multipleStatements: true
    });

    console.log('✓ Connected to MySQL server');

    // Use the database
    const dbName = process.env.DB_NAME || 'quickbasket';
    await connection.query(`USE \`${dbName}\``);
    console.log(`✓ Using database '${dbName}'`);

    // Read and execute schema
    const schemaPath = path.join(__dirname, '..', 'database', 'create-tables.sql');
    
    if (!fs.existsSync(schemaPath)) {
      throw new Error(`Schema file not found: ${schemaPath}`);
    }
    
    const schema = fs.readFileSync(schemaPath, 'utf8');
    
    console.log('✓ Creating tables...');
    await connection.query(schema);
    console.log('✓ Tables created successfully');

    // Check tables
    const [tables] = await connection.query('SHOW TABLES');
    console.log(`✓ Found ${tables.length} tables in database\n`);
    
    console.log('📊 Tables created:');
    tables.forEach((row, idx) => {
      const tableName = Object.values(row)[0];
      console.log(`  ${idx + 1}. ${tableName}`);
    });

    console.log('\n✅ Database setup complete!\n');
    console.log('Next steps:');
    console.log('1. Start backend: npm run dev');
    console.log('2. Backend will connect to MySQL automatically');
    console.log('3. Test at: http://localhost:5173\n');
    
  } catch (error) {
    console.error('\n❌ Database setup failed:', error.message);
    
    if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.log('\n💡 Solution: Check your MySQL password');
      console.log('   Edit backend/.env and set DB_PASSWORD=your_password');
    } else if (error.code === 'ER_BAD_DB_ERROR') {
      console.log('\n💡 Solution: Database does not exist');
      console.log('   Create it in MySQL Workbench:');
      console.log('   CREATE DATABASE quickbasket;');
    } else if (error.code === 'ECONNREFUSED') {
      console.log('\n💡 Solution: MySQL server is not running');
      console.log('   Start MySQL service');
    }
    
    console.log();
    process.exit(1);
  } finally {
    if (connection) await connection.end();
  }
}

setupDatabase();
