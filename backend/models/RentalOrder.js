const mongoose = require('mongoose');

const rentedBookItemSchema = new mongoose.Schema(
  {
    book: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    format: {
      type: String,
      enum: ['Hardcover', 'Paperback', 'E-Book'],
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least 1'],
    },
    feePerBook: {
      type: Number,
      required: true,
      min: [0, 'Fee per book cannot be negative'],
    },
  },
  { _id: false }
);

/**
 * Schema representing a completed mock rental checkout order in MongoDB.
 */
const rentalOrderSchema = new mongoose.Schema(
  {
    orderCode: {
      type: String,
      required: true,
      unique: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    items: {
      type: [rentedBookItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Order must contain at least one book item',
      },
    },
    orderDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    dueDate: {
      type: Date,
      required: true,
    },
    totalRentalFee: {
      type: Number,
      required: true,
      min: [0, 'Total rental fee cannot be negative'],
    },
    status: {
      type: String,
      enum: ['Confirmed', 'Returned', 'Cancelled'],
      default: 'Confirmed',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('RentalOrder', rentalOrderSchema);