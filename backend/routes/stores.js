const express = require('express');
const router = express.Router();
const storeController = require('../controllers/storeController');
const inventoryController = require('../controllers/inventoryController');
const { authenticate, authorize } = require('../middleware/auth');

// Public routes
router.get('/nearby', storeController.getNearbyStores);
router.get('/my/stores', authenticate, authorize('shopkeeper'), storeController.getMyStores);
router.get('/', storeController.getStores);
router.get('/:id/products', storeController.getStoreProducts);
router.get('/:id', storeController.getStoreById);

// Shopkeeper routes
router.post('/', authenticate, authorize('shopkeeper'), storeController.createStore);
router.put('/:id', authenticate, authorize('shopkeeper', 'admin'), storeController.updateStore);
router.put('/:id/hours', authenticate, authorize('shopkeeper', 'admin'), storeController.updateOperatingHours);
router.get('/:id/revenue', authenticate, authorize('shopkeeper', 'admin'), storeController.getStoreRevenue);

// Nested store inventory routes (used by SKInventoryPage)
router.post('/:id/inventory', authenticate, authorize('shopkeeper', 'admin'), inventoryController.createInventoryItem);
router.put('/:id/inventory/:invId', authenticate, authorize('shopkeeper', 'admin'), inventoryController.updateInventoryItem);
router.delete('/:id/inventory/:invId', authenticate, authorize('shopkeeper', 'admin'), inventoryController.deleteInventoryItem);

module.exports = router;
