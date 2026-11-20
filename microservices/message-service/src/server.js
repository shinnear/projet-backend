const { connectDB } = require('./config/db');
const { startRegistry } = require('./config/registry');
const { PORT } = require('./config/env');
const app = require('./app');

(async () => {
  try {
    await connectDB();
    const server = app.listen(PORT, () => {
      console.log('message-service listening on', PORT);
      startRegistry();
    });
    const shutdown = () => server.close(() => process.exit(0));
    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
  } catch (e) {
    console.error('Failed to start:', e);
    process.exit(1);
  }
})();