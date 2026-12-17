# QuickBasket – Setup Guide

> **"More than quick delivery. A smarter way to shop locally."**  
> **Pillars:** Freshness · Fairness · Neighborhoods

## 1. Prerequisites
- **Node.js** >= 20.x
- **MySQL** >= 8.0 (running on port `3306`)
- **Git**

## 2. Clone & Install Dependencies
```powershell
git clone https://github.com/misraharmain4-art/QB.git
cd QB

# Backend
cd backend
npm install

# Frontend
cd ..\frontend
npm install
```

## 3. Configure Environment Variables
1. Copy `.env.example` (or edit `backend/.env` and `frontend/.env`). See [ENVIRONMENT_VARIABLES.md](./ENVIRONMENT_VARIABLES.md) for all keys.
2. Set your MySQL password:
```powershell
cd backend
node set-password.js <YOUR_MYSQL_PASSWORD>
npm run test-mysql
```

## 4. Initialize & Sync Database (48 Tables + Seed Data)
```powershell
cd backend
node sync-db.js
```
This idempotently creates all tables, reconciles columns/ENUMs, seeds Hyderabad service areas, categories, products, stores, default coupons (`WELCOME50`, `FRESH10`), category return policies, sample tracked batches, and demo accounts.

## 5. Run Development Servers
```powershell
# Terminal 1 – Backend (port 5001)
cd backend
npm run dev

# Terminal 2 – Frontend (port 5173)
cd frontend
npm run dev
```
Open **http://localhost:5173/**.

## 6. Demo Accounts (`Password@123`)
- **Customer:** `priya@quickbasket.in`
- **Shopkeeper:** `ravi@quickbasket.in` / `sunita@quickbasket.in`
- **Delivery Partner:** `delivery1@quickbasket.in`
- **Admin:** `admin@quickbasket.in`
