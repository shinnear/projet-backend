const axios = require('axios');

const REGISTRY = process.env.REGISTRY_URL || 'http://localhost:8761';
const CACHE_TTL_MS = 5000;

const cache = new Map(); // serviceName -> { instance, expiresAt }

async function fetchInstances(serviceName) {
  const response = await axios.get(`${REGISTRY}/services/${serviceName}`, { timeout: 3000 });
  const instances = Array.isArray(response.data) ? response.data : [];
  return instances.filter((instance) => instance.status === 'UP');
}

/**
 * Resolve a logical service name to a reachable instance using the registry.
 * Results are cached for a few seconds to keep the proxy fast.
 */
async function discover(serviceName) {
  const now = Date.now();
  const cached = cache.get(serviceName);
  if (cached && cached.expiresAt > now) return cached.instance;

  const up = await fetchInstances(serviceName);
  if (!up.length) throw new Error(`No UP instance for ${serviceName}`);

  const instance = up[Math.floor(Math.random() * up.length)];
  cache.set(serviceName, { instance, expiresAt: now + CACHE_TTL_MS });
  return instance;
}

function invalidate(serviceName) {
  cache.delete(serviceName);
}

function serviceBaseUrl(instance) {
  return `http://${instance.host}:${instance.port}`;
}

module.exports = { discover, invalidate, serviceBaseUrl, REGISTRY };
