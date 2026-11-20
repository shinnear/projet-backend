require('dotenv').config();
process.env.PORT = process.env.PORT || '3007';
process.env.MONGO_URI = process.env.MONGO_URI || '';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me-at-least-32-chars!';
process.env.REGISTRY_URL = process.env.REGISTRY_URL || 'http://localhost:8761';
process.env.SERVICE_HOSTNAME = process.env.SERVICE_HOSTNAME || 'localhost';
module.exports = {
  PORT: Number(process.env.PORT),
  MONGO_URI: process.env.MONGO_URI,
  JWT_SECRET: process.env.JWT_SECRET,
  REGISTRY_URL: process.env.REGISTRY_URL,
  SERVICE_HOSTNAME: process.env.SERVICE_HOSTNAME,
  NODE_ENV: process.env.NODE_ENV || 'development'
};
