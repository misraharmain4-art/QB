# ⚡ Quick MySQL Connection (3 Commands)

Your MySQL is running and `quickbasket` database exists.  
Only your password is missing from the config.

## Run These 3 Commands:

```powershell
# 1. Set your MySQL password
node configure-mysql.js

# 2. Create tables and seed data
npm run setup-db

# 3. Verify everything works
npm run test-mysql
```

## Done! ✅

Your backend will show:
```
✅ MySQL connected → localhost:3306/quickbasket
🚀 QuickBasket API running on port 5000
```

Login at: http://localhost:5173
- Email: john@example.com
- Password: password123

---

**Full guide**: See [MYSQL-SETUP.md](../MYSQL-SETUP.md) for detailed instructions.
