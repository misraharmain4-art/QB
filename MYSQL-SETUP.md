# 🔌 MySQL Connection Setup Guide

## Current Status

✅ **MySQL Server**: Running (port 3306)  
✅ **Database Created**: `quickbasket`  
✅ **Backend Configured**: mysql2 connection pool ready  
❌ **Missing**: MySQL password in `.env` file

## 🎯 Quick Fix (3 Steps)

### Step 1: Configure MySQL Password

Run the interactive configuration script:

```powershell
cd E:\Quickbasket\backend
node configure-mysql.js
```

This will prompt you for your MySQL root password and securely save it to `.env`.

**What it does:**
- Updates `DB_PASSWORD` in your `.env` file
- Uses your existing database name `quickbasket`
- Never exposes passwords in code or logs

### Step 2: Create Tables & Seed Data

```powershell
npm run setup-db
```

**What it does:**
- Creates all 26 tables from `database/schema.sql`
- Seeds initial data (cities, stores, products, users)
- Uses transactions for data integrity

### Step 3: Verify Connection

```powershell
node test-mysql.js
```

This will verify:
- ✓ MySQL server is accessible
- ✓ Database exists
- ✓ Credentials are correct
- ✓ Tables are created

## 🔧 Manual Configuration (Alternative)

If you prefer to edit `.env` manually:

1. **Find your MySQL password**
   - Open MySQL Workbench
   - Check the connection you're using
   - Note the password

2. **Edit `.env` file**
   ```env
   DB_HOST=localhost
   DB_PORT=3306
   DB_NAME=quickbasket
   DB_USER=root
   DB_PASSWORD=your_actual_password_here
   DB_SSL=false
   ```

3. **Continue with Steps 2 & 3 above**

## 🧪 Test Your Setup

After configuration, your backend will show:

```
✅ MySQL connected → localhost:3306/quickbasket
🚀 QuickBasket API running on port 5000 [development]
```

## 📊 What Gets Created

### 26 Database Tables:

**Geography:**
- cities, service_areas

**Users & Auth:**
- users, refresh_tokens, password_reset_tokens
- customer_profiles, delivery_partner_profiles

**Stores:**
- stores, store_service_areas

**Catalog:**
- categories, products, inventory

**Orders:**
- orders, order_items, order_status_history

**Delivery:**
- delivery_assignments

**Payments:**
- payments, financial_transactions

**Reviews:**
- store_reviews, delivery_reviews

**Platform:**
- notifications, platform_config

### Seed Data:

**1 City**: Hyderabad  
**8 Service Areas**: Major localities  
**9 Users**:
- 1 Admin: admin@quickbasket.in / admin123
- 3 Customers: john@example.com, jane@example.com, mike@example.com
- 3 Shopkeepers: store1-3@example.com
- 2 Delivery Partners: dp1-2@example.com

**3 Stores**: SuperMart Express, FreshMart, QuickGrocer  
**11 Categories**: Fruits, Vegetables, Dairy, etc.  
**33 Products**: Various grocery items  
**60+ Inventory Items**: Products stocked across stores

## 🔒 Security Notes

**Your setup is secure:**
- ✅ Password stored in `.env` (not in git)
- ✅ `.env` is in `.gitignore`
- ✅ Connection uses mysql2 connection pooling
- ✅ SQL injection prevention (parameterized queries)
- ✅ No passwords in frontend code
- ✅ No passwords in logs (shows `***` only)

## 🚨 Troubleshooting

### "Access denied for user 'root'@'localhost'"

**Cause**: Password mismatch  
**Fix**: Run `node configure-mysql.js` and enter correct password

### "Cannot find module 'mysql2'"

**Cause**: Dependencies not installed  
**Fix**: 
```powershell
cd backend
npm install
```

### "Database does not exist"

**Cause**: Database not created yet  
**Fix**: Run `npm run setup-db`

### "MySQL service not running"

**Cause**: MySQL stopped  
**Fix**: 
```powershell
net start MySQL80
```

### "Port 3306 already in use"

**Cause**: Another MySQL instance running  
**Fix**: Check MySQL Workbench connections, use that port

## 📱 After Setup - Login & Test

**Frontend**: http://localhost:5173

**Test Account (Customer)**:
- Email: john@example.com
- Password: password123

**Test Flow**:
1. Login with test account
2. Browse stores near Hyderabad
3. Add products to cart
4. Complete checkout
5. Track order status

**Other Test Accounts**:
- Shopkeeper: store1@example.com / password123
- Delivery Partner: dp1@example.com / password123
- Admin: admin@quickbasket.in / admin123

## 🎯 Next Steps

After MySQL is connected:

1. **Test the app** - Login and place a test order
2. **Configure payments** - Add Razorpay keys to `.env`
3. **Enable maps** - Add Google Maps API key to frontend `.env`
4. **Set up emails** - Configure SMTP in backend `.env`

## 📚 Database Management

**View data in MySQL Workbench:**
```sql
USE quickbasket;
SHOW TABLES;
SELECT * FROM users;
SELECT * FROM stores;
SELECT * FROM products;
```

**Reset database:**
```powershell
cd backend
npm run setup-db
# This will recreate tables if needed
```

**Backup database:**
```powershell
mysqldump -u root -p quickbasket > backup.sql
```

## ✅ Verification Checklist

After completing setup:

- [ ] MySQL service is running
- [ ] `.env` has correct DB_PASSWORD
- [ ] `node test-mysql.js` passes all tests
- [ ] `npm run setup-db` completes successfully
- [ ] Backend shows "MySQL connected" message
- [ ] Can login to frontend with test account
- [ ] Can browse stores and products

---

**Need Help?**

Check the main [README.md](./README.md) or [QUICKSTART.md](./QUICKSTART.md) for more details.
