require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const { getGridFSBucket } = require('./config/gridfs');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health & GridFS check route
app.get('/api/health', (req, res) => {
  try {
    const bucket = getGridFSBucket();
    res.json({
      status: 'ok',
      message: 'Server & GridFS are ready',
      bucketName: bucket.s.bucketName,
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
});