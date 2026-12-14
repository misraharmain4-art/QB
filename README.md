# 🛒 QuickBasket - Hyperlocal Grocery Marketplace

A full-stack hyperlocal grocery delivery platform connecting customers with nearby stores for 10-30 minute deliveries.

## 🚀 Quick Start

### Prerequisites
- Node.js 20+ ([Download](https://nodejs.org/))
- MySQL 8.0+ ([Download](https://dev.mysql.com/downloads/))
- npm or yarn

### 1. Install Dependencies

```powershell
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 2. Set Up Database

**Start MySQL service:**
```powershell
# Windows: Start MySQL service
net start MySQL80
```

**Create and seed database:**
```powershell
cd backend
npm run setup-db
```

This will:
- Create `quickbasket_db` database
- Run schema migrations (26 tables)
- Seed initial data (cities, stores, products, users)

**Seed Data Credentials:**
- Admin: `admin@quickbasket.in` / `admin123`
- Customer: `john@example.com` / `password123`
- Shopkeeper: `store1@example.com` / `password123`
- Delivery Partner: `dp1@example.com` / `password123`

### 3. Configure Environment

Backend (`.env` already configured):
```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=        # Empty for default MySQL
DB_NAME=quickbasket_db
PORT=5000
```

Frontend (`.env` already configured):
```env
VITE_API_URL=http://localhost:5000/api/v1
VITE_SOCKET_URL=http://localhost:5000
```

### 4. Run the Application

**Terminal 1 - Backend:**
```powershell
cd backend
npm run dev
```
Backend runs on [http://localhost:5000](http://localhost:5000)

**Terminal 2 - Frontend:**
```powershell
cd frontend
npm run dev
```
Frontend runs on [http://localhost:5173](http://localhost:5173)

## 📱 Access the Application

Open [http://localhost:5173](http://localhost:5173) in your browser.

**Test Accounts:**
- **Customer**: john@example.com / password123
- **Shopkeeper**: store1@example.com / password123
- **Delivery Partner**: dp1@example.com / password123
- **Admin**: admin@quickbasket.in / admin123

## 🏗️ Project Structure

```
quickbasket/
├── backend/                # Express API
│   ├── config/            # Database, Passport configuration
│   ├── controllers/       # Request handlers
│   ├── middleware/        # Auth, rate limiting, error handling
│   ├── models/           # Database models
│   ├── routes/           # API route definitions
│   ├── services/         # Business logic layer
│   ├── utils/            # Helpers (JWT, logging, geo)
│   ├── app.js            # Express app setup
│   ├── server.js         # HTTP server + Socket.IO
│   └── setup-db.js       # Database initialization script
│
├── frontend/              # React + Vite
│   ├── src/
│   │   ├── components/   # Reusable UI components
│   │   ├── context/      # Auth & Cart context
│   │   ├── layouts/      # Page layouts
│   │   ├── pages/        # Route pages
│   │   │   ├── auth/     # Login, Register, Reset Password
│   │   │   ├── customer/ # Shopping, Cart, Orders
│   │   │   ├── shopkeeper/ # Store management
│   │   │   ├── delivery/ # Delivery assignments
│   │   │   └── admin/    # Platform administration
│   │   ├── services/     # API client
│   │   └── styles/       # Tailwind CSS
│   └── index.html
│
├── database/              # SQL scripts
│   ├── schema.sql        # Database schema (26 tables)
│   └── seed.sql          # Initial data
│
└── docs/                 # Architecture documentation
    ├── 01-requirements.md
    ├── 02-system-architecture.md
    ├── 03-er-diagram.md
    ├── 04-api-endpoints.md
    ├── 05-role-permission-matrix.md
    ├── 06-workflows.md
    └── 07-deployment-architecture.md
```

## 🎯 Core Features

### Customer Features
✅ Browse nearby stores by location  
✅ Search products across categories  
✅ Add to cart (single store per session)  
✅ Checkout with delivery address  
✅ Payment: Online (Razorpay) + COD  
✅ Real-time order tracking  
✅ Order history with filtering  
✅ Profile management

### Shopkeeper Features
✅ Store profile management  
✅ Inventory management (add/edit/stock updates)  
✅ Order management with status updates  
✅ Revenue analytics  
✅ Operating hours configuration

### Delivery Partner Features
✅ View assigned deliveries  
✅ Accept/reject assignments  
✅ Update delivery status  
✅ Earnings tracking  
✅ Delivery history

### Admin Features
✅ User management (all roles)  
✅ Store approval workflow  
✅ Order oversight across platform  
✅ Financial reporting  
✅ Platform configuration  
✅ System analytics

## 🛠️ Tech Stack

**Frontend:**
- React 18 + Vite
- React Router v6
- Tailwind CSS
- React Query (TanStack Query)
- Axios
- Context API

**Backend:**
- Node.js + Express
- MySQL 8.0
- JWT Authentication
- Socket.IO (real-time)
- bcryptjs (password hashing)
- Winston (logging)

**Integrations (Planned):**
- Razorpay (payments)
- Google Maps API (location services)
- Google OAuth (social login)
- Cloudinary (image uploads)

## 📡 API Endpoints

Base URL: `http://localhost:5000/api/v1`

### Authentication
- `POST /auth/register` - Register new user
- `POST /auth/login` - Login
- `POST /auth/refresh` - Refresh access token
- `GET /auth/profile` - Get user profile
- `PUT /auth/profile` - Update profile
- `POST /auth/logout` - Logout

### Stores
- `GET /stores/nearby?lat=&lng=` - Find nearby stores
- `GET /stores/:id` - Store details with inventory
- `POST /stores` - Create store (shopkeeper)
- `PUT /stores/:id` - Update store

### Cart
- `GET /cart` - Get cart
- `POST /cart/items` - Add to cart
- `PUT /cart/items/:id` - Update quantity
- `DELETE /cart/items/:id` - Remove item

### Orders
- `POST /orders` - Create order from cart
- `GET /orders/my` - Customer orders
- `GET /orders/:id` - Order details
- `PUT /orders/:id/status` - Update status
- `POST /orders/:id/cancel` - Cancel order

### Inventory
- `GET /inventory/store/:store_id` - Store inventory
- `POST /inventory` - Add product (shopkeeper)
- `PUT /inventory/:id` - Update item
- `PUT /inventory/:id/stock` - Update stock

### Payments
- `POST /payments/initiate` - Initiate payment
- `POST /payments/webhook` - Razorpay webhook
- `POST /payments/refund` - Process refund (admin)

[Full API documentation](./docs/04-api-endpoints.md)

## 🔐 Security Features

- JWT access tokens (15min) + refresh tokens (7d)
- bcrypt password hashing (cost 12)
- Rate limiting (100 req/15min per IP)
- Helmet.js security headers
- CORS configuration
- SQL injection prevention (parameterized queries)
- Input validation
- Role-based access control (RBAC)

## 🗄️ Database Schema

26 tables organized into domains:
- **User Management**: users, refresh_tokens, password_resets
- **Geography**: cities, service_areas
- **Store Management**: stores, store_service_areas
- **Catalog**: categories, products, inventory
- **Orders**: orders, order_items, order_status_history
- **Delivery**: delivery_partners, assignments
- **Payments**: payments, financial_transactions
- **Reviews**: store_reviews, delivery_reviews
- **Platform**: platform_config, notifications

[View ER Diagram](./docs/03-er-diagram.md)

## 🚢 Deployment

### Production Setup

**Backend (Railway/Render):**
1. Connect GitHub repository
2. Set environment variables
3. Deploy from `backend` directory
4. Auto-deploy on push

**Frontend (Vercel):**
1. Import GitHub repository
2. Set build command: `npm run build`
3. Set output directory: `dist`
4. Deploy

**Database:**
- PlanetScale (MySQL-compatible)
- Aiven MySQL
- AWS RDS

[Deployment Guide](./docs/07-deployment-architecture.md)

## 🧪 Testing

```powershell
# Backend tests
cd backend
npm test

# Frontend tests
cd frontend
npm test
```

## 📝 Development Roadmap

**Phase 1-4**: ✅ Complete
- Architecture documentation
- Database schema & seed data
- Complete frontend (33 pages)
- All dashboard pages

**Phase 5**: ✅ Complete
- Backend models, services, controllers
- API routes
- Authentication & authorization
- Order management
- Payment integration structure

**Phase 6**: 🚧 In Progress
- MySQL database setup
- Payment gateway integration (Razorpay)
- Google Maps integration
- Real-time delivery tracking (Socket.IO)
- Image uploads (Cloudinary)
- Email notifications

**Phase 7**: 📋 Planned
- Comprehensive testing
- Performance optimization
- Production deployment
- Monitoring & logging setup

## 🤝 Contributing

This is a learning/portfolio project. Contributions welcome!

## 📄 License

MIT License - feel free to use for learning purposes

## 🐛 Known Issues

- MySQL must be installed and running (not included in quickstart)
- Payment integration requires Razorpay API keys
- Google Maps requires API key for location features
- Email service not yet implemented (logs only)

## 💬 Support

For issues or questions:
1. Check the [documentation](./docs/)
2. Review the [API endpoints](./docs/04-api-endpoints.md)
3. Check the [workflows](./docs/06-workflows.md)

---

**Built with** ❤️ **using React, Express, and MySQL**
