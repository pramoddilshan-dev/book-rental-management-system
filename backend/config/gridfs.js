const mongoose = require('mongoose');
const { GridFSBucket } = require('mongodb');

let bucket;

const getGridFSBucket = () => {
  if (!bucket) {
    const db = mongoose.connection.db;
    if (!db) {
      throw new Error('MongoDB connection is not initialized yet');
    }
    bucket = new GridFSBucket(db, {
      bucketName: 'bookCovers',
    });
  }
  return bucket;
};

module.exports = { getGridFSBucket };