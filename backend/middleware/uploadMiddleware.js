const multer = require('multer');

// Keep uploaded files in memory so buffers can be streamed directly into MongoDB GridFS
const storage = multer.memoryStorage();

/**
 * Allow only standard image MIME types for book cover uploads.
 */
const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only JPEG, PNG, and WebP image files are allowed for cover images'), false);
  }
};

const uploadCover = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB limit per cover image
  },
});

module.exports = { uploadCover };