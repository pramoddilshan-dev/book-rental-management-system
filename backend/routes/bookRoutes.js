const express = require('express');
const {
  getBooks,
  getBookById,
  getBookCover,
  createBook,
} = require('../controllers/bookController');
const { protect } = require('../middleware/authMiddleware');
const { uploadCover } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.get('/', getBooks);
router.get('/:id', getBookById);
router.get('/:id/cover', getBookCover);

// Protected book creation with Multer single-file upload ("coverImage")
router.post('/', protect, uploadCover.single('coverImage'), createBook);

module.exports = router;