const axios = require('axios');
const { PORT, REGISTRY_URL, SERVICE_HOSTNAME } = require('./env');

function startRegistry() {
  const instanceId = `${SERVICE_HOSTNAME}:internship-service:${PORT}`;
  const register = async () => {
    try {
      await axios.post(`${REGISTRY_URL}/register`, {
        appName: 'INTERNSHIP-SERVICE', instanceId, host: SERVICE_HOSTNAME, port: PORT,
        healthUrl: `http://${SERVICE_HOSTNAME}:${PORT}/health`
      }, { timeout: 3000 });
      console.log('Registered INTERNSHIP-SERVICE');
    } catch (e) { console.error('Registry register failed:', e.message); }
  };
  register();
  setInterval(async () => {
    try { await axios.post(`${REGISTRY_URL}/heartbeat`, { appName: 'INTERNSHIP-SERVICE', instanceId }, { timeout: 3000 }); }
    catch (e) { register(); }
  }, 30000);
  const stop = async () => {
    try { await axios.delete(`${REGISTRY_URL}/register`, { data: { appName: 'INTERNSHIP-SERVICE', instanceId }, timeout: 3000 }); } catch (e) {}
    process.exit(0);
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

async function discover(serviceName) {
  const r = await axios.get(`${REGISTRY_URL}/services/${serviceName}`, { timeout: 3000 });
  const list = r.data || [];
  const up = list.filter(i => i.status === 'UP');
  if (!up.length) throw new Error('No instance');
  return up[Math.floor(Math.random() * up.length)];
}

module.exports = { startRegistry, discover };
