const mongoose = require('mongoose');

const BOOK_CATEGORIES = ['Fiction', 'Non-Fiction', 'Academic', 'Comics'];
const BOOK_FORMATS = ['Hardcover', 'Paperback', 'E-Book'];

/**
 * Schema for catalog books stored in MongoDB.
 * Cover images are referenced by GridFS file metadata rather than external URLs.
 */
const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Book title is required'],
      trim: true,
      index: true,
    },
    author: {
      type: String,
      required: [true, 'Author name is required'],
      trim: true,
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Book description is required'],
      trim: true,
    },
    coverImage: {
      fileId: {
        type: mongoose.Schema.Types.ObjectId,
        default: null,
      },
      filename: {
        type: String,
        default: null,
      },
      contentType: {
        type: String,
        default: 'image/jpeg',
      },
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: {
        values: BOOK_CATEGORIES,
        message: 'Category must be one of: Fiction, Non-Fiction, Academic, Comics',
      },
      index: true,
    },
    format: {
      type: String,
      required: [true, 'Format is required'],
      enum: {
        values: BOOK_FORMATS,
        message: 'Format must be one of: Hardcover, Paperback, E-Book',
      },
      index: true,
    },
    availableCopies: {
      type: Number,
      required: [true, 'Available copies count is required'],
      min: [0, 'Available copies cannot be negative'],
      default: 1,
      index: true,
    },
    rentalFee: {
      type: Number,
      min: [0, 'Rental fee cannot be negative'],
      default: null, // Falls back to RENTAL_FEE_PER_BOOK in .env when null
    },
  },
  {
    timestamps: true,
  }
);

// Compound text index to support fast keyword search across title, author, and description
bookSchema.index({ title: 'text', author: 'text', description: 'text' });

module.exports = mongoose.model('Book', bookSchema);
module.exports.BOOK_CATEGORIES = BOOK_CATEGORIES;
module.exports.BOOK_FORMATS = BOOK_FORMATS;