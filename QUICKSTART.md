# ⚡ QuickBasket - Quick Start Guide

## ✅ Current Status

**Frontend**: ✅ Running on http://localhost:5173  
**Backend**: ✅ Running on http://localhost:5000  
**Database**: ⚠️ MySQL not configured (app works in limited mode)

## 🎯 What Works Right Now

You can access the frontend and explore the UI:
- ✅ Browse all pages (Home, Stores, Products, Cart, etc.)
- ✅ View all dashboard layouts (Customer, Shopkeeper, Delivery, Admin)
- ✅ See the complete design and user flows
- ⚠️ Backend API calls will fail without MySQL

## 🗄️ To Enable Full Functionality

### 1. Install MySQL (Windows)

**Download MySQL 8.0:**
https://dev.mysql.com/downloads/installer/

**During installation:**
- Choose "Developer Default"
- Set root password (or leave empty)
- Note your credentials

**Verify MySQL is running:**
```powershell
mysql --version
net start MySQL80
```

### 2. Set Up Database

```powershell
cd E:\Quickbasket\backend
npm run setup-db
```

This will:
- Create `quickbasket_db` database
- Create all 26 tables
- Insert seed data (users, stores, products)

### 3. Restart Backend

The backend will auto-restart when it detects the database is available.

**Alternatively, manually restart:**
```powershell
# Press Ctrl+C in the backend terminal
# Then run again:
npm run dev
```

## 🧪 Test the Application

### Without MySQL (Current State)
1. Open http://localhost:5173
2. Explore the UI
3. See page designs and layouts
4. API calls will show errors (expected)

### With MySQL (Full Functionality)
1. Open http://localhost:5173
2. Login with test account:
   - **Email**: john@example.com
   - **Password**: password123
3. Browse stores near you
4. Add items to cart
5. Place orders
6. Track deliveries

## 🔑 Test Accounts (After DB Setup)

| Role | Email | Password |
|------|-------|----------|
| Customer | john@example.com | password123 |
| Shopkeeper | store1@example.com | password123 |
| Delivery Partner | dp1@example.com | password123 |
| Admin | admin@quickbasket.in | admin123 |

## 🌐 Application URLs

- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:5000
- **API Health**: http://localhost:5000/health
- **API Docs**: http://localhost:5000/api/v1/health

## 🛑 Stopping the Application

Both servers are running in background processes.

**To stop:**
```powershell
# In Kiro: Stop background processes
# Or manually: Press Ctrl+C in each terminal
```

## 📂 Project Structure

```
E:\Quickbasket\
├── backend/           # Express API (port 5000)
├── frontend/          # React app (port 5173)
├── database/          # SQL schema & seed files
└── docs/             # Full documentation
```

## 🐛 Troubleshooting

### "Port 5000 already in use"
```powershell
# Windows: Kill process on port 5000
netstat -ano | findstr :5000
taskkill /PID <PID> /F
```

### "MySQL connection failed"
1. Check MySQL is running: `net start MySQL80`
2. Verify credentials in `backend\.env`
3. Run database setup: `npm run setup-db`

### "npm command not found"
Install Node.js from https://nodejs.org/

### Frontend loads but API fails
This is normal without MySQL. Backend is running but database operations fail gracefully.

## 🚀 Next Steps

1. **Install MySQL** to enable full functionality
2. **Run database setup**: `npm run setup-db`
3. **Login and test** the full order flow
4. **Review documentation** in `/docs` folder

## 📚 Additional Resources

- [Full README](./README.md) - Complete documentation
- [Architecture](./docs/02-system-architecture.md)
- [API Endpoints](./docs/04-api-endpoints.md)
- [Database Schema](./docs/03-er-diagram.md)

---

**Current Status**: Frontend ✅ | Backend ✅ | Database ⚠️ (pending MySQL installation)
