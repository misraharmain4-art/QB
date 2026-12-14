/**
 * MySQL Configuration Helper
 * Securely sets your MySQL password in .env file
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

console.log('\n🔧 QuickBasket MySQL Configuration\n');
console.log('This will update your .env file with your MySQL credentials.\n');

rl.question('Enter MySQL root password (or press Enter if no password): ', (password) => {
  const envPath = path.join(__dirname, '.env');
  let envContent = fs.readFileSync(envPath, 'utf8');
  
  // Update DB_PASSWORD line
  envContent = envContent.replace(
    /^DB_PASSWORD=.*$/m,
    `DB_PASSWORD=${password}`
  );
  
  // Also update DB_NAME to match the existing database
  envContent = envContent.replace(
    /^DB_NAME=.*$/m,
    `DB_NAME=quickbasket`
  );
  
  fs.writeFileSync(envPath, envContent);
  
  console.log('\n✓ Configuration saved to .env');
  console.log('\nNext steps:');
  console.log('1. Run: npm run setup-db');
  console.log('2. Backend will restart automatically\n');
  
  rl.close();
});
