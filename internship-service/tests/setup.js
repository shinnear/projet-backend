const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');

let mongoServer;

beforeAll(async () => {
  jest.setTimeout(120000);
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
  process.env.PORT = process.env.PORT || '3007';
  process.env.MONGO_URI = '';
  process.env.REGISTRY_URL = 'http://localhost:9999';
  process.env.SERVICE_HOSTNAME = 'localhost';
  mongoServer = await MongoMemoryServer.create();
  process.env.MONGO_URI = mongoServer.getUri();
  await connectDB();
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
});
