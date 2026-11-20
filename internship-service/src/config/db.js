const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongoServer;
async function connectDB() {
  let uri = process.env.MONGO_URI;
  if (!uri) {
    mongoServer = await MongoMemoryServer.create();
    uri = mongoServer.getUri();
    process.env.MONGO_URI = uri;
  }
  await mongoose.connect(uri);
  console.log('MongoDB connected');
}
async function disconnectDB() { await mongoose.disconnect(); if (mongoServer) await mongoServer.stop(); }
module.exports = { connectDB, disconnectDB };
