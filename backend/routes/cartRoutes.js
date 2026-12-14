const express = require('express');
const {
  getCart,
  addToCart,
  updateCartItemQuantity,
  removeCartItem,
  syncGuestCart,
} = require('../controllers/cartController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

// All persistent cart endpoints require an authenticated JWT user
router.use(protect);

router.get('/', getCart);
router.post('/items', addToCart);
router.patch('/items', updateCartItemQuantity);
router.delete('/items/:bookId', removeCartItem);
router.post('/sync', syncGuestCart);

module.exports = router;