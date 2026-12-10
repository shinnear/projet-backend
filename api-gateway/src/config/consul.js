const Consul = require('consul');
const os = require('os');

const consul = new Consul({
  host: process.env.CONSUL_HOST || 'consul',
  port: process.env.CONSUL_PORT || 8500,
  promisify: true,
});

/**
 * Register this service instance with Consul.
 * Consul will poll /health every 10s to verify the instance is alive.
 * On SIGINT/SIGTERM the service deregisters cleanly.
 *
 * @param {string} name  - Logical service name  e.g. 'user-service'
 * @param {number} port  - Port this instance listens on
 */
async function register(name, port) {
  const address = process.env.SERVICE_ADDRESS || '127.0.0.1';
  const id = `${name}-${os.hostname()}-${port}`;

  await consul.agent.service.register({
    id,
    name,
    address,
    port: Number(port),
    check: {
      http: `http://${address}:${port}/health`,
      interval: '10s',
      timeout: '5s',
      deregistercriticalserviceafter: '1m',
    },
  });

  console.log(`[consul] ${id} registered (${address}:${port})`);

  const deregister = async () => {
    try {
      await consul.agent.service.deregister(id);
      console.log(`[consul] ${id} deregistered`);
    } catch (e) {
      console.error(`[consul] deregister error:`, e.message);
    }
    process.exit(0);
  };

  process.on('SIGINT', deregister);
  process.on('SIGTERM', deregister);
}

/**
 * Discover a healthy instance of a service.
 * Returns a base URL like http://offre-service:3002
 *
 * @param {string} name - Logical service name to look up
 * @returns {Promise<string>}
 */
async function discover(name) {
  const nodes = await consul.health.service({ service: name, passing: true });
  if (!nodes || !nodes.length) {
    throw new Error(`No healthy instance of ${name} found in Consul`);
  }
  const { Address, Port } = nodes[Math.floor(Math.random() * nodes.length)].Service;
  return `http://${Address}:${Port}`;
}

module.exports = { register, discover, resolve: discover };

