const express = require('express');
const router = express.Router();

// Import route modules
const authRoutes = require('./auth');
const userRoutes = require('./users');
const storeRoutes = require('./stores');
const cartRoutes = require('./cart');
const orderRoutes = require('./orders');
const inventoryRoutes = require('./inventory');
const paymentRoutes = require('./payments');
const categoryRoutes = require('./categories');
const productRoutes = require('./products');
const reviewRoutes = require('./reviews');
const cityRoutes = require('./cities');
const locationRoutes = require('./location');
const uploadRoutes = require('./upload');
const expiryRoutes = require('./expiry');
const shopkeeperRoutes = require('./shopkeeper');
const deliveryRoutes = require('./delivery');
const adminRoutes = require('./admin');
const returnRoutes = require('./returns');
const rewardRoutes = require('./rewards');
const householdRoutes = require('./household');

// Health check at /api/v1/health
router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'QuickBasket API',
    timestamp: new Date().toISOString(),
  });
});

// Mount routes
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/stores', storeRoutes);
router.use('/cart', cartRoutes);
router.use('/orders', orderRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/categories', categoryRoutes);
router.use('/products', productRoutes);
router.use('/reviews', reviewRoutes);
router.use('/cities', cityRoutes);
router.use('/location', locationRoutes);
router.use('/upload', uploadRoutes);
router.use('/expiry', expiryRoutes);
router.use('/payments', paymentRoutes);
router.use('/shopkeeper', shopkeeperRoutes);
router.use('/delivery', deliveryRoutes);
router.use('/admin', adminRoutes);
router.use('/returns', returnRoutes);
router.use('/rewards', rewardRoutes);
router.use('/household', householdRoutes);

module.exports = router;
