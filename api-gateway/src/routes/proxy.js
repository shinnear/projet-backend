const express = require('express');
const { createProxyMiddleware, fixRequestBody } = require('http-proxy-middleware');
const { resolve } = require('../config/consul');

const router = express.Router();

/**
 * Route table — maps public API path prefixes to Consul service names.
 *
 * pathRewrite strips the /api prefix so the downstream service receives
 * the path it registers internally.
 *
 * Example:
 *   Client sends  GET /api/users/123
 *   Gateway strips /api → user-service receives  GET /users/123
 *
 *   Client sends  GET /api/trainings
 *   Gateway strips /api → formation-service receives  GET /trainings
 *   formation-service is mounted at /api/trainings, so it handles /trainings correctly.
 *
 * The `router` function is called once per request to resolve a healthy
 * instance from Consul, enabling zero-config load balancing.
 */
const routes = [
  // ── user-service ──────────────────────────────────────────────
  { prefix: '/api/auth',          service: 'user-service'        },
  { prefix: '/api/users',         service: 'user-service'        },
  { prefix: '/api/avis',          service: 'user-service'        },
  { prefix: '/api/backoffice',    service: 'user-service'        },

  // ── offre-service ─────────────────────────────────────────────
  { prefix: '/api/offres',           service: 'offre-service'    },
  { prefix: '/api/recommandations',  service: 'offre-service'    },

  // ── formation-service ─────────────────────────────────────────
  // formation-service registers routes at /api/trainings and /api/quizzes
  // After stripping /api the service receives /trainings and /quizzes
  { prefix: '/api/trainings',    service: 'formation-service'    },
  { prefix: '/api/quizzes',      service: 'formation-service'    },

  // ── microprojet-service ───────────────────────────────────────
  { prefix: '/api/domaines',     service: 'microprojet-service'  },
  { prefix: '/api/microprojets', service: 'microprojet-service'  },
  { prefix: '/api/categories',   service: 'microprojet-service'  },

  // ── candidature-service ───────────────────────────────────────
  { prefix: '/api/cvs',          service: 'candidature-service'  },
  { prefix: '/api/candidatures', service: 'candidature-service'  },
];

routes.forEach(({ prefix, service }) => {
  router.use(
    prefix,
    createProxyMiddleware({
      target: 'http://placeholder',
      changeOrigin: true,

      // Strip /api so the service receives the path it registers:
      //   /api/users   → /users
      //   /api/trainings → /trainings  (formation-service uses /api/trainings mount)
      pathRewrite: (path) => path.replace(/^\/api/, ''),

      // Per-request: resolve a healthy instance from Consul
      router: () => resolve(service),

      // Re-attach body when express.json() was used upstream
      onProxyReq: fixRequestBody,

      // Network-level proxy error → 502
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
