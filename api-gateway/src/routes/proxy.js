const express = require('express');
const { createProxyMiddleware, fixRequestBody } = require('http-proxy-middleware');
const { resolve } = require('../config/consul');

const router = express.Router();

/**
 * Route table — maps public API path prefixes to Consul service names
 * and their internal rewrite paths, exactly as described in the gateway lab.
 *
 * pathRewrite strips the public prefix and replaces it with the internal path
 * the microservice registers.
 *
 * Example:
 *   Client:  GET /api/users/123
 *   Gateway: pathRewrite '^/api/users' → '/users'
 *   Service: receives  GET /users/123
 *
 * The router() function is called once per request to resolve a healthy
 * instance from Consul (passing:true), enabling live load-balancing.
 */
const routes = [
  // ── user-service ──────────────────────────────────────────────
  { prefix: '/api/auth',          service: 'user-service',         rewrite: '/auth'          },
  { prefix: '/api/users',         service: 'user-service',         rewrite: '/users'         },
  { prefix: '/api/avis',          service: 'user-service',         rewrite: '/avis'          },
  { prefix: '/api/backoffice',    service: 'user-service',         rewrite: '/backoffice'    },

  // ── offre-service ─────────────────────────────────────────────
  { prefix: '/api/offres',           service: 'offre-service',     rewrite: '/offres'           },
  { prefix: '/api/recommandations',  service: 'offre-service',     rewrite: '/recommandations'  },

  // ── formation-service ─────────────────────────────────────────
  // formation-service mounts at /api/trainings and /api/quizzes
  // After stripping /api the service receives /trainings and /quizzes
  { prefix: '/api/trainings',    service: 'formation-service',     rewrite: '/api/trainings' },
  { prefix: '/api/quizzes',      service: 'formation-service',     rewrite: '/api/quizzes'   },

  // ── microprojet-service ───────────────────────────────────────
  { prefix: '/api/domaines',     service: 'microprojet-service',   rewrite: '/domaines'      },
  { prefix: '/api/microprojets', service: 'microprojet-service',   rewrite: '/microprojets'  },
  { prefix: '/api/categories',   service: 'microprojet-service',   rewrite: '/categories'    },

  // ── candidature-service ───────────────────────────────────────
  { prefix: '/api/cvs',          service: 'candidature-service',   rewrite: '/cvs'           },
  { prefix: '/api/candidatures', service: 'candidature-service',   rewrite: '/candidatures'  },

  // ── internship-service ────────────────────────────────────────
  { prefix: '/api/internships',  service: 'internship-service',    rewrite: '/api/internships'  },
  { prefix: '/api/applications', service: 'internship-service',    rewrite: '/api/applications' },
  { prefix: '/api/agreements',   service: 'internship-service',    rewrite: '/api/agreements'   },
  { prefix: '/api/matching',     service: 'internship-service',    rewrite: '/api/matching'     },
  { prefix: '/api/uploads',      service: 'internship-service',    rewrite: '/api/uploads'      },
];

routes.forEach(({ prefix, service, rewrite }) => {
  router.use(
    prefix,
    createProxyMiddleware({
      // Placeholder — overridden per-request by router() below
      target: 'http://placeholder',
      changeOrigin: true,

      // Rewrite the public path to the internal service path (lab step 5)
      pathRewrite: { [`^${prefix}`]: rewrite },

      // Per-request: resolve a healthy instance from Consul (lab step 4-5)
      router: () => resolve(service),

      // Re-attach body when express.json() was used upstream (lab step 10)
      onProxyReq: fixRequestBody,

      // Network-level proxy error → 502 (lab step 5)
      onError: (err, req, res) => {
        console.error(`[gateway] ${service} :`, err.message);
        if (!res.headersSent) {
          res.status(502).json({ error: `${service} indisponible` });
        }
      },
    })
  );
});

module.exports = router;
