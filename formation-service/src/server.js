const loadEnv = require('./config/env');
loadEnv();

const app = require('./app');
const connectDB = require('./config/db');
const { register } = require('./config/consul');

const PORT = process.env.PORT || 3003;

async function startServer() {
  try {
    await connectDB();
    app.listen(PORT, '0.0.0.0', async () => {
      console.log(`[formation-service] Running on port ${PORT}`);
      await register('formation-service', PORT);
    });
  } catch (error) {
    console.error('[formation-service] Startup failed:', error.message);
    process.exit(1);
  }
}

startServer();
