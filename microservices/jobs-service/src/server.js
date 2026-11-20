const express = require('express');
const axios = require('axios');

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3002;
const REGISTRY = process.env.REGISTRY_URL || 'http://localhost:8761';
const HOST = process.env.SERVICE_HOSTNAME || 'localhost';
const APP_NAME = 'JOBS-SERVICE';
const INSTANCE_ID = HOST + ':' + APP_NAME + ':' + PORT;

app.get('/health', (req, res) => res.json({ status: 'UP', service: APP_NAME }));

app.get('/api/companies/:id', (req, res) => res.json({ id: req.params.id, name: 'Demo Company' }));

async function register() {
  try {
    await axios.post(
      REGISTRY + '/register',
      {
        appName: APP_NAME,
        instanceId: INSTANCE_ID,
        host: HOST,
        port: Number(PORT),
        healthUrl: 'http://' + HOST + ':' + PORT + '/health'
      },
      { timeout: 3000 }
    );
    console.log('Registered ' + APP_NAME + ' at ' + HOST + ':' + PORT);
  } catch (error) {
    console.error('Registry unavailable:', error.message);
  }
}

app.listen(PORT, () => {
  console.log(APP_NAME + ' listening on ' + PORT);
  register();
  setInterval(async () => {
    try {
      await axios.post(REGISTRY + '/heartbeat', { appName: APP_NAME, instanceId: INSTANCE_ID }, { timeout: 3000 });
    } catch {
      register();
    }
  }, 30000);
});
