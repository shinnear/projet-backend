const mongoose = require('mongoose');

async function connectDB() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error('[internship-service] MONGO_URI env variable is required');
  }
  await mongoose.connect(uri);
  console.log('[internship-service] MongoDB connected:', uri);
}

async function disconnectDB() {
  await mongoose.disconnect();
}

module.exports = { connectDB, disconnectDB };
