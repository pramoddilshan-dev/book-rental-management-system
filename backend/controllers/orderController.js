const crypto = require('crypto');
const mongoose = require('mongoose');
const Cart = require('../models/Cart');
const Book = require('../models/Book');
const RentalOrder = require('../models/RentalOrder');
const { sendRentalConfirmationEmail } = require('../config/mailer');

/**
 * Generates a human-readable unique rental order ID (e.g., RNT-20261214-8F3A).
 * @returns {string}
 */
const generateOrderCode = () => {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `RNT-${datePart}-${randomPart}`;
};

/**
 * @desc    Perform mock checkout, persist rental order, decrement book stock,
 *          clear cart, and send confirmation email via Nodemailer
 * @route   POST /api/orders/checkout
 * @access  Private
 */
const checkoutOrder = async (req, res) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id });

    // Allow passing direct items if cart is empty, otherwise use persisted cart items
    const sourceItems =
      cart && cart.items.length > 0
        ? cart.items
        : Array.isArray(req.body?.items)
          ? req.body.items
          : [];

    if (!sourceItems || sourceItems.length === 0) {
      return res.status(400).json({ message: 'Your rental cart is empty' });
    }

    const defaultFee = Number(process.env.RENTAL_FEE_PER_BOOK) || 250;
    const rentalDays = Number(process.env.RENTAL_DAYS) || 14;

    const orderItems = [];
    const booksToUpdate = [];
    let totalRentalFee = 0;

    // Validate stock and calculate fees for every item before mutating inventory
    for (const rawItem of sourceItems) {
      const bookId = rawItem.book || rawItem.bookId;
      const quantity = Number(rawItem.quantity);

      if (!bookId || !mongoose.Types.ObjectId.isValid(bookId)) {
        return res.status(400).json({ message: 'Invalid book ID in checkout items' });
      }

      if (!Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({ message: 'Item quantity must be at least 1' });
      }

      const book = await Book.findById(bookId);
      if (!book) {
        return res.status(404).json({ message: `Book not found for ID ${bookId}` });
      }

      if (book.availableCopies < quantity) {
        return res.status(400).json({
          message: `Insufficient available copies for "${book.title}". Requested: ${quantity}, Available: ${book.availableCopies}`,
        });
      }

      const format = rawItem.format || book.format;
      const feePerBook =
        book.rentalFee !== null && book.rentalFee !== undefined
          ? Number(book.rentalFee)
          : defaultFee;

      totalRentalFee += feePerBook * quantity;

      orderItems.push({
        book: book._id,
        title: book.title,
        format,
        quantity,
        feePerBook,
      });

      booksToUpdate.push({
        bookDoc: book,
        quantity,
      });
    }

    const orderDate = new Date();
    const dueDate = new Date(orderDate.getTime() + rentalDays * 24 * 60 * 60 * 1000);

    const order = await RentalOrder.create({
      orderCode: generateOrderCode(),
      user: req.user._id,
      items: orderItems,
      orderDate,
      dueDate,
      totalRentalFee,
      status: 'Confirmed',
    });

    // Decrement available copies for each rented book
    for (const entry of booksToUpdate) {
      entry.bookDoc.availableCopies = Math.max(entry.bookDoc.availableCopies - entry.quantity, 0);
      await entry.bookDoc.save();
    }

    // Clear user's cart after successful checkout
    if (cart) {
      cart.items = [];
      await cart.save();
    }

    // Send confirmation email via Nodemailer
    let emailStatus = { sent: false };
    try {
      emailStatus = await sendRentalConfirmationEmail({
        user: req.user,
        order,
      });
    } catch (mailError) {
      // Do not fail the completed order if SMTP delivery encounters a transient issue
      console.error('Rental confirmation email error:', mailError.message);
      emailStatus = { sent: false, error: mailError.message };
    }

    return res.status(201).json({
      message: 'Rental checkout completed successfully',
      order,
      emailStatus,
    });
  } catch (error) {
    console.error('Checkout error:', error.message);
    return res.status(500).json({ message: 'Failed to complete checkout' });
  }
};

/**
 * @desc    Get all rental orders for the logged-in user
 * @route   GET /api/orders
 * @access  Private
 */
const getMyOrders = async (req, res) => {
  try {
    const orders = await RentalOrder.find({ user: req.user._id }).sort({ createdAt: -1 });
    return res.status(200).json({ orders });
  } catch (error) {
    console.error('Get orders error:', error.message);
    return res.status(500).json({ message: 'Failed to load rental orders' });
  }
};

/**
 * @desc    Get a single rental order by ID for the logged-in user
 * @route   GET /api/orders/:id
 * @access  Private
 */
const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid order ID' });
    }

    const order = await RentalOrder.findOne({ _id: id, user: req.user._id });
    if (!order) {
      return res.status(404).json({ message: 'Rental order not found' });
    }

    return res.status(200).json({ order });
  } catch (error) {
    console.error('Get order by ID error:', error.message);
    return res.status(500).json({ message: 'Failed to load rental order' });
  }
};

module.exports = {
  checkoutOrder,
  getMyOrders,
  getOrderById,
};