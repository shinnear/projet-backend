require('dotenv').config();
const mongoose = require('mongoose');
const app = require('./app');
const { register } = require('./config/consul');

const PORT      = process.env.PORT      || 3005;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/candidatures_db';

mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log('[candidature-service] Connected to MongoDB:', MONGO_URI);
    app.listen(PORT, '0.0.0.0', async () => {
      console.log(`[candidature-service] Running on port ${PORT}`);
      await register('candidature-service', PORT);
    });
  })
  .catch((err) => {
    console.error('[candidature-service] MongoDB connection error:', err.message);
    process.exit(1);
  });
