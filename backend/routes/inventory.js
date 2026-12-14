const express = require('express');
const router = express.Router();
const inventoryController = require('../controllers/inventoryController');
const { authenticate, authorize } = require('../middleware/auth');

// Get inventory (public for specific store)
router.get('/store/:store_id', inventoryController.getStoreInventory);

// Shopkeeper routes
router.post('/', authenticate, authorize(['shopkeeper']), inventoryController.createInventoryItem);
router.put('/:id', authenticate, authorize(['shopkeeper']), inventoryController.updateInventoryItem);
router.put('/:id/stock', authenticate, authorize(['shopkeeper']), inventoryController.updateStock);
router.post('/bulk-update', authenticate, authorize(['shopkeeper']), inventoryController.bulkUpdateStock);
router.delete('/:id', authenticate, authorize(['shopkeeper']), inventoryController.deleteInventoryItem);

module.exports = router;
