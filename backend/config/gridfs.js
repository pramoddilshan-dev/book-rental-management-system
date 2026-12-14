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

module.exports = { getGridFSBucket };