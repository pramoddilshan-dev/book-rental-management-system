const mongoose = require('mongoose');

/**
 * Establishes a connection to MongoDB using the URI defined in environment variables.
 * Exits the process on failure so process managers/nodemon can surface the error clearly.
 */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB Connected: ${conn.connection.host} (${conn.connection.name})`);
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    process.exit(1);
  }
};

module.exports = connectDB;