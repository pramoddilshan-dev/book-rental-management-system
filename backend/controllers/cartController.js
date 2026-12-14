const mongoose = require('mongoose');
const Cart = require('../models/Cart');
const Book = require('../models/Book');

/**
 * Helper to fetch a user's cart with populated book details and compute summary metrics.
 * @param {string} userId
 */
const buildCartResponse = async (userId) => {
  let cart = await Cart.findOne({ user: userId }).populate(
    'items.book',
    'title author category format availableCopies rentalFee coverImage'
  );

  if (!cart) {
    cart = await Cart.create({ user: userId, items: [] });
  }

  // Filter out any orphaned items in case a book was deleted
  const validItems = cart.items.filter((item) => Boolean(item.book));
  if (validItems.length !== cart.items.length) {
    cart.items = validItems;
    await cart.save();
  }

  const defaultFee = Number(process.env.RENTAL_FEE_PER_BOOK) || 250;

  const formattedItems = cart.items.map((item) => {
    const unitFee =
      item.book.rentalFee !== null && item.book.rentalFee !== undefined
        ? Number(item.book.rentalFee)
        : defaultFee;

    return {
      book: item.book,
      format: item.format,
      quantity: item.quantity,
      unitFee,
      subtotal: unitFee * item.quantity,
    };
  });

  const totalItems = formattedItems.reduce((sum, item) => sum + item.quantity, 0);
  const estimatedTotal = formattedItems.reduce((sum, item) => sum + item.subtotal, 0);

  return {
    cartId: cart._id,
    items: formattedItems,
    totalItems,
    estimatedTotal,
  };
};

/**
 * @desc    Get current user's rental cart
 * @route   GET /api/cart
 * @access  Private
 */
const getCart = async (req, res) => {
  try {
    const data = await buildCartResponse(req.user._id);
    return res.status(200).json(data);
  } catch (error) {
    console.error('Get cart error:', error.message);
    return res.status(500).json({ message: 'Failed to load rental cart' });
  }
};

/**
 * @desc    Add a book (with selected format and quantity) to the user's cart
 * @route   POST /api/cart/items
 * @access  Private
 */
const addToCart = async (req, res) => {
  try {
    const { bookId, format, quantity = 1 } = req.body;
    const qtyToAdd = Number(quantity);

    if (!bookId || !mongoose.Types.ObjectId.isValid(bookId)) {
      return res.status(400).json({ message: 'Valid bookId is required' });
    }

    if (!Number.isInteger(qtyToAdd) || qtyToAdd < 1) {
      return res.status(400).json({ message: 'Quantity must be a positive integer' });
    }

    const book = await Book.findById(bookId);
    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    const selectedFormat = format || book.format;
    if (!['Hardcover', 'Paperback', 'E-Book'].includes(selectedFormat)) {
      return res.status(400).json({ message: 'Invalid book format selected' });
    }

    if (book.availableCopies < 1) {
      return res.status(400).json({ message: 'This book is currently out of stock' });
    }

    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      cart = new Cart({ user: req.user._id, items: [] });
    }

    const existingIndex = cart.items.findIndex(
      (item) => item.book.toString() === bookId && item.format === selectedFormat
    );

    const currentQty = existingIndex > -1 ? cart.items[existingIndex].quantity : 0;
    const nextQty = currentQty + qtyToAdd;

    if (nextQty > book.availableCopies) {
      return res.status(400).json({
        message: `Only ${book.availableCopies} copy/copies available for "${book.title}"`,
      });
    }

    if (existingIndex > -1) {
      cart.items[existingIndex].quantity = nextQty;
    } else {
      cart.items.push({
        book: bookId,
        format: selectedFormat,
        quantity: qtyToAdd,
      });
    }

    await cart.save();
    const data = await buildCartResponse(req.user._id);
    return res.status(200).json({ message: 'Book added to rental cart', ...data });
  } catch (error) {
    console.error('Add to cart error:', error.message);
    return res.status(500).json({ message: 'Failed to add book to cart' });
  }
};

/**
 * @desc    Update quantity of a specific book + format in cart (removes item if quantity <= 0)
 * @route   PATCH /api/cart/items
 * @access  Private
 */
const updateCartItemQuantity = async (req, res) => {
  try {
    const { bookId, format, quantity } = req.body;
    const nextQty = Number(quantity);

    if (!bookId || !mongoose.Types.ObjectId.isValid(bookId)) {
      return res.status(400).json({ message: 'Valid bookId is required' });
    }

    if (!Number.isInteger(nextQty)) {
      return res.status(400).json({ message: 'Quantity must be an integer' });
    }

    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      return res.status(404).json({ message: 'Cart not found' });
    }

    const itemIndex = cart.items.findIndex(
      (item) =>
        item.book.toString() === bookId && (!format || item.format === format)
    );

    if (itemIndex === -1) {
      return res.status(404).json({ message: 'Item not found in cart' });
    }

    if (nextQty <= 0) {
      cart.items.splice(itemIndex, 1);
    } else {
      const book = await Book.findById(bookId);
      if (!book) {
        return res.status(404).json({ message: 'Book not found' });
      }
      if (nextQty > book.availableCopies) {
        return res.status(400).json({
          message: `Only ${book.availableCopies} copy/copies available for "${book.title}"`,
        });
      }
      cart.items[itemIndex].quantity = nextQty;
    }

    await cart.save();
    const data = await buildCartResponse(req.user._id);
    return res.status(200).json({ message: 'Cart updated', ...data });
  } catch (error) {
    console.error('Update cart item error:', error.message);
    return res.status(500).json({ message: 'Failed to update cart item' });
  }
};

/**
 * @desc    Remove an item from the user's cart
 * @route   DELETE /api/cart/items/:bookId?format=Paperback
 * @access  Private
 */
const removeCartItem = async (req, res) => {
  try {
    const { bookId } = req.params;
    const format = req.query.format || req.body?.format;

    if (!mongoose.Types.ObjectId.isValid(bookId)) {
      return res.status(400).json({ message: 'Invalid bookId' });
    }

    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      return res.status(404).json({ message: 'Cart not found' });
    }

    cart.items = cart.items.filter((item) => {
      const sameBook = item.book.toString() === bookId;
      if (!sameBook) return true;
      return format ? item.format !== format : false;
    });

    await cart.save();
    const data = await buildCartResponse(req.user._id);
    return res.status(200).json({ message: 'Item removed from cart', ...data });
  } catch (error) {
    console.error('Remove cart item error:', error.message);
    return res.status(500).json({ message: 'Failed to remove item from cart' });
  }
};

/**
 * @desc    Merge guest cart items into the authenticated user's persistent MongoDB cart
 * @route   POST /api/cart/sync
 * @access  Private
 */
const syncGuestCart = async (req, res) => {
  try {
    const { items = [] } = req.body;

    if (!Array.isArray(items)) {
      return res.status(400).json({ message: 'Items must be an array' });
    }

    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      cart = new Cart({ user: req.user._id, items: [] });
    }

    for (const incoming of items) {
      if (!incoming?.bookId || !mongoose.Types.ObjectId.isValid(incoming.bookId)) {
        continue;
      }

      const book = await Book.findById(incoming.bookId);
      if (!book || book.availableCopies < 1) {
        continue;
      }

      const selectedFormat = ['Hardcover', 'Paperback', 'E-Book'].includes(incoming.format)
        ? incoming.format
        : book.format;

      const addQty = Math.max(parseInt(incoming.quantity, 10) || 1, 1);

      const existingIdx = cart.items.findIndex(
        (item) => item.book.toString() === incoming.bookId && item.format === selectedFormat
      );

      if (existingIdx > -1) {
        cart.items[existingIdx].quantity = Math.min(
          cart.items[existingIdx].quantity + addQty,
          book.availableCopies
        );
      } else {
        cart.items.push({
          book: incoming.bookId,
          format: selectedFormat,
          quantity: Math.min(addQty, book.availableCopies),
        });
      }
    }

    await cart.save();
    const data = await buildCartResponse(req.user._id);
    return res.status(200).json({ message: 'Guest cart synced successfully', ...data });
  } catch (error) {
    console.error('Sync cart error:', error.message);
    return res.status(500).json({ message: 'Failed to sync guest cart' });
  }
};

module.exports = {
  getCart,
  addToCart,
  updateCartItemQuantity,
  removeCartItem,
  syncGuestCart,
};