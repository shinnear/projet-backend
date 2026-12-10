const express = require('express');
const { createProxyMiddleware, fixRequestBody } = require('http-proxy-middleware');
const { resolve } = require('../config/consul');

const router = express.Router();

/**
 * Route table — maps public path prefixes to Consul service names.
 *
 * pathRewrite strips the /api prefix so the downstream service receives
 * the path it already knows (e.g. /api/users → /users).
 *
 * The `router` function is called per request to get a fresh URL from
 * Consul, enabling live load-balancing across multiple instances.
 */
const routes = [
  // ── user-service ──────────────────────────────────────────────
  { prefix: '/api/auth',       service: 'user-service',        rewrite: '' },
  { prefix: '/api/users',      service: 'user-service',        rewrite: '' },
  { prefix: '/api/avis',       service: 'user-service',        rewrite: '' },
  { prefix: '/api/backoffice', service: 'user-service',        rewrite: '' },

  // ── offre-service ─────────────────────────────────────────────
  { prefix: '/api/offres',           service: 'offre-service', rewrite: '' },
  { prefix: '/api/recommandations',  service: 'offre-service', rewrite: '' },

  // ── formation-service ─────────────────────────────────────────
  { prefix: '/api/trainings', service: 'formation-service',    rewrite: '' },
  { prefix: '/api/quizzes',   service: 'formation-service',    rewrite: '' },
  { prefix: '/api/formations', service: 'formation-service',   rewrite: '' },
  { prefix: '/api/quizz',     service: 'formation-service',    rewrite: '' },

  // ── microprojet-service ───────────────────────────────────────
  { prefix: '/api/domaines',      service: 'microprojet-service', rewrite: '' },
  { prefix: '/api/microprojets',  service: 'microprojet-service', rewrite: '' },
  { prefix: '/api/categories',    service: 'microprojet-service', rewrite: '' },

  // ── candidature-service ───────────────────────────────────────
  { prefix: '/api/cvs',           service: 'candidature-service', rewrite: '' },
  { prefix: '/api/candidatures',  service: 'candidature-service', rewrite: '' },
];

routes.forEach(({ prefix, service, rewrite }) => {
  router.use(
    prefix,
    createProxyMiddleware({
      // Placeholder — overridden per-request by the router function below
      target: 'http://placeholder',
      changeOrigin: true,

      // Strip /api prefix: /api/users/123 → /users/123
      pathRewrite: { [`^${prefix}`]: rewrite || prefix.replace('/api', '') },

      // Called once per request — resolves a healthy instance from Consul
      router: () => resolve(service),

      // Re-attach body after express.json() consumed the stream
      onProxyReq: fixRequestBody,

      // Network-level proxy error (service unreachable) → 502
      onError: (err, req, res) => {
        console.error(`[gateway] proxy error → ${service}:`, err.message);
        if (!res.headersSent) {
          res.status(502).json({ error: `${service} indisponible`, detail: err.message });
        }
      },
    })
  );
});

module.exports = router;
