/**
 * Quick Password Setter
 * Sets MySQL password in .env file
 * Usage: node set-password.js your_password
 */

const fs = require('fs');
const path = require('path');

const password = process.argv[2] !== undefined ? process.argv[2] : null;

if (password === null) {
  console.log('\nUsage: node set-password.js your_mysql_password');
  console.log('Or for empty password: node set-password.js ""');
  console.log('\nExample: node set-password.js mypassword123\n');
  process.exit(1);
}

try {
  const envPath = path.join(__dirname, '.env');
  let envContent = fs.readFileSync(envPath, 'utf8');
  
  // Update DB_PASSWORD line
  envContent = envContent.replace(
    /^DB_PASSWORD=.*$/m,
    `DB_PASSWORD=${password}`
  );
  
  fs.writeFileSync(envPath, envContent);
  
  console.log('\n✓ MySQL password updated in .env');
  console.log('\nNext steps:');
  console.log('1. Test connection: npm run test-mysql');
  console.log('2. Create tables: npm run setup-db');
  console.log('3. Start backend: npm run dev\n');
  
} catch (error) {
  console.error('Error:', error.message);
  process.exit(1);
}
