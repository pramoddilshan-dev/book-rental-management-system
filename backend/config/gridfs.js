const { Readable } = require('stream');
const mongoose = require('mongoose');
const { GridFSBucket } = require('mongodb');

let bucket;

/**
 * Lazily initializes and returns a shared GridFSBucket instance for storing
 * and streaming binary book cover images inside MongoDB.
 */
const getGridFSBucket = () => {
  if (!bucket) {
    const db = mongoose.connection.db;
    if (!db) {
      throw new Error('MongoDB connection is not initialized yet');
    }

    // Dedicated bucket keeps book cover files and chunks isolated from other collections
    bucket = new GridFSBucket(db, {
      bucketName: 'bookCovers',
    });
  }

  return bucket;
};

/**
 * Uploads an in-memory file buffer to MongoDB GridFS and returns file metadata.
 * Uses `uploadStream.id` upon stream completion so it works across MongoDB driver versions.
 * @param {Buffer} buffer
 * @param {string} filename
 * @param {string} contentType
 * @returns {Promise<{ fileId: mongoose.Types.ObjectId, filename: string, contentType: string }>}
 */
const uploadBufferToGridFS = (buffer, filename, contentType = 'image/jpeg') => {
  return new Promise((resolve, reject) => {
    const gridFSBucket = getGridFSBucket();
    const uniqueName = `${Date.now()}-${filename.replace(/\s+/g, '-')}`;

    const uploadStream = gridFSBucket.openUploadStream(uniqueName, {
      contentType,
    });

    const readableStream = Readable.from(buffer);

    uploadStream.on('error', (error) => {
      reject(error);
    });

    uploadStream.on('finish', () => {
      resolve({
        fileId: uploadStream.id,
        filename: uniqueName,
        contentType,
      });
    });

    readableStream.pipe(uploadStream);
  });
};

module.exports = { getGridFSBucket, uploadBufferToGridFS };