const mongoose = require('mongoose');
const Book = require('../models/Book');
const { getGridFSBucket, uploadBufferToGridFS } = require('../config/gridfs');

/**
 * @desc    Fetch books with combined search, category/format/availability filters, and pagination
 * @route   GET /api/books?search=&category=&format=&availability=all|available&page=1&limit=10
 * @access  Public
 */
const getBooks = async (req, res) => {
  try {
    const {
      search = '',
      category = '',
      format = '',
      availability = 'all',
      page = 1,
      limit = 10,
    } = req.query;

    const filter = {};

    // Case-insensitive partial match across title, author, and description
    if (search && search.trim() !== '') {
      const searchRegex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { title: searchRegex },
        { author: searchRegex },
        { description: searchRegex },
      ];
    }

    // Apply category filter if provided and not "All"
    if (category && category.trim() !== '' && category !== 'All') {
      filter.category = category.trim();
    }

    // Apply format filter if provided and not "All"
    if (format && format.trim() !== '' && format !== 'All') {
      filter.format = format.trim();
    }

    // Filter only books with at least one available copy when requested
    if (availability === 'available') {
      filter.availableCopies = { $gt: 0 };
    }

    const pageNumber = Math.max(parseInt(page, 10) || 1, 1);
    const pageSize = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 50);
    const skip = (pageNumber - 1) * pageSize;

    const [books, totalItems] = await Promise.all([
      Book.find(filter).sort({ createdAt: -1, _id: 1 }).skip(skip).limit(pageSize),
      Book.countDocuments(filter),
    ]);

    const totalPages = Math.max(Math.ceil(totalItems / pageSize), 1);

    return res.status(200).json({
      books,
      pagination: {
        currentPage: pageNumber,
        itemsPerPage: pageSize,
        totalItems,
        totalPages,
        hasNextPage: pageNumber < totalPages,
        hasPrevPage: pageNumber > 1,
      },
    });
  } catch (error) {
    console.error('Get books error:', error.message);
    return res.status(500).json({ message: 'Failed to fetch books' });
  }
};

/**
 * @desc    Fetch single book details by ID
 * @route   GET /api/books/:id
 * @access  Public
 */
const getBookById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid book ID' });
    }

    const book = await Book.findById(id);
    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    return res.status(200).json({ book });
  } catch (error) {
    console.error('Get book by ID error:', error.message);
    return res.status(500).json({ message: 'Failed to fetch book details' });
  }
};

/**
 * @desc    Stream a book's cover image directly from MongoDB GridFS
 * @route   GET /api/books/:id/cover
 * @access  Public
 */
const getBookCover = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid book ID' });
    }

    const book = await Book.findById(id).select('coverImage title');
    if (!book || !book.coverImage || !book.coverImage.fileId) {
      return res.status(404).json({ message: 'Cover image not found for this book' });
    }

    const bucket = getGridFSBucket();
    const fileId = new mongoose.Types.ObjectId(book.coverImage.fileId);

    // Confirm file exists in GridFS before piping download stream
    const files = await bucket.find({ _id: fileId }).toArray();
    if (!files || files.length === 0) {
      return res.status(404).json({ message: 'Cover image file missing in GridFS' });
    }

    res.set('Content-Type', book.coverImage.contentType || files[0].contentType || 'image/jpeg');
    res.set('Cache-Control', 'public, max-age=86400');

    const downloadStream = bucket.openDownloadStream(fileId);

    downloadStream.on('error', (err) => {
      console.error('GridFS stream error:', err.message);
      if (!res.headersSent) {
        res.status(500).json({ message: 'Error streaming cover image' });
      }
    });

    downloadStream.pipe(res);
  } catch (error) {
    console.error('Get book cover error:', error.message);
    return res.status(500).json({ message: 'Failed to retrieve cover image' });
  }
};

/**
 * @desc    Create a new book record and upload its cover image to GridFS
 * @route   POST /api/books
 * @access  Private
 */
const createBook = async (req, res) => {
  try {
    const { title, author, description, category, format, availableCopies, rentalFee } = req.body;

    if (!title || !author || !description || !category || !format) {
      return res.status(400).json({
        message: 'Title, author, description, category, and format are required',
      });
    }

    if (!req.file) {
      return res.status(400).json({
        message: 'Cover image file is required (field name: coverImage)',
      });
    }

    const uploadedCover = await uploadBufferToGridFS(
      req.file.buffer,
      req.file.originalname,
      req.file.mimetype
    );

    const parsedCopies = availableCopies !== undefined ? Number(availableCopies) : 1;
    if (Number.isNaN(parsedCopies) || parsedCopies < 0) {
      return res.status(400).json({ message: 'availableCopies must be a non-negative number' });
    }

    const parsedFee =
      rentalFee !== undefined && rentalFee !== '' ? Number(rentalFee) : null;

    const book = await Book.create({
      title: title.trim(),
      author: author.trim(),
      description: description.trim(),
      category: category.trim(),
      format: format.trim(),
      availableCopies: parsedCopies,
      rentalFee: parsedFee,
      coverImage: uploadedCover,
    });

    return res.status(201).json({
      message: 'Book created and cover stored in GridFS successfully',
      book,
    });
  } catch (error) {
    console.error('Create book error:', error.message);
    return res.status(400).json({ message: error.message || 'Failed to create book' });
  }
};

module.exports = {
  getBooks,
  getBookById,
  getBookCover,
  createBook,
};