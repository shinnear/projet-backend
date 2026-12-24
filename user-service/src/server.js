require('dotenv').config();
const mongoose = require('mongoose');
const app = require('./app');
const { register } = require('./config/consul');

const PORT     = process.env.PORT     || 3001;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/users_db';

mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log('[user-service] Connected to MongoDB:', MONGO_URI);
    app.listen(PORT, '0.0.0.0', async () => {
      console.log(`[user-service] Running on port ${PORT}`);
      await register('user-service', PORT);
    });
  })
  .catch((err) => {
    console.error('[user-service] MongoDB connection error:', err.message);
    process.exit(1);
  });
