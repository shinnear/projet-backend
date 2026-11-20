const axios = require('axios');
const { PORT, REGISTRY_URL, SERVICE_HOSTNAME } = require('./env');

function startRegistry() {
  const instanceId = `${SERVICE_HOSTNAME}:message-service:${PORT}`;
  const register = async () => {
    try {
      await axios.post(`${REGISTRY_URL}/register`, {
        appName: 'MESSAGE-SERVICE', instanceId, host: SERVICE_HOSTNAME, port: PORT,
        healthUrl: `http://${SERVICE_HOSTNAME}:${PORT}/health`
      }, { timeout: 3000 });
      console.log('Registered MESSAGE-SERVICE');
    } catch (e) { console.error('Registry register failed:', e.message); }
  };
  register();
  setInterval(async () => {
    try { await axios.post(`${REGISTRY_URL}/heartbeat`, { appName: 'MESSAGE-SERVICE', instanceId }, { timeout: 3000 }); }
    catch (e) { register(); }
  }, 30000);
  const stop = async () => {
    try { await axios.delete(`${REGISTRY_URL}/register`, { data: { appName: 'MESSAGE-SERVICE', instanceId }, timeout: 3000 }); } catch (e) {}
    process.exit(0);
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}
module.exports = { startRegistry };