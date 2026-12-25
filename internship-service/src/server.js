require('./config/env');
const { connectDB }  = require('./config/db');
const { register }   = require('./config/consul');
const app            = require('./app');

const PORT = Number(process.env.PORT || 3007);

(async () => {
  try {
    await connectDB();

    // Rebuild text index to include the 'metier' field if the schema changed
    const Internship = require('./models/Internship');
    await Internship.syncIndexes();

    // Listen on 0.0.0.0 so the container is reachable by other containers
    app.listen(PORT, '0.0.0.0', async () => {
      console.log(`[internship-service] Running on port ${PORT}`);
      await register('internship-service', PORT);
    });

    const shutdown = () => process.exit(0);
    process.on('SIGTERM', shutdown);
    process.on('SIGINT',  shutdown);
  } catch (e) {
    console.error('[internship-service] Failed to start:', e);
    process.exit(1);
  }
})();
