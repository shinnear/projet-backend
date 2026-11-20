const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { createProxyMiddleware } = require('http-proxy-middleware');
const axios = require('axios');

const { resolveRoute, isPublicRequest, describeRoutes } = require('./config/routes');
const { discover, invalidate, serviceBaseUrl, REGISTRY } = require('./services/discovery');

const app = express();
const PORT = Number(process.env.PORT || 8080);

app.disable('x-powered-by');
app.use(helmet());
app.use(
  cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 1000,
    standardHeaders: true,
    legacyHeaders: false
  })
);

/** Health of the gateway itself. */
app.get('/health', (req, res) => {
  res.json({ status: 'UP', service: 'api-gateway', registry: REGISTRY });
});

/** Introspection: which prefix is routed to which service. */
app.get('/gateway/routes', (req, res) => {
  res.json({ routes: describeRoutes() });
});

/** Introspection: instances currently registered in the registry. */
app.get('/gateway/services', async (req, res) => {
  try {
    const response = await axios.get(`${REGISTRY}/services`, { timeout: 3000 });
    res.json(response.data);
  } catch (error) {
    res.status(503).json({
      error: {
        code: 'REGISTRY_UNAVAILABLE',
        message: 'Cannot reach service registry',
        details: [error.message]
      }
    });
  }
});

/** Authentication gate. OPTIONS is always allowed (CORS preflight). */
app.use((req, res, next) => {
  if (req.method === 'OPTIONS') return next();

  const route = resolveRoute(req.path);
  if (!route) return next(); // unknown path -> 404 handler below
  if (isPublicRequest(route, req)) return next();

  const authorization = req.headers.authorization;
  if (!authorization || !authorization.startsWith('Bearer ')) {
    return res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Missing or invalid Authorization header',
        details: []
      }
    });
  }
  next();
});

/** One proxy, target resolved per request from the routes table. */
const proxy = createProxyMiddleware({
  changeOrigin: true,
  xfwd: true,
  router: async (req) => {
    const route = resolveRoute(req.path);
    if (!route) throw new Error('No route for ' + req.path);
    try {
      const instance = await discover(route.service);
      return serviceBaseUrl(instance);
    } catch (error) {
      invalidate(route.service);
      throw error;
    }
  },
  on: {
    proxyReq: (proxyReq, req) => {
      // Do not leak internal headers.
      proxyReq.removeHeader('x-internal-token');
    },
    error: (error, req, res) => {
      if (res.headersSent) return;
      const route = resolveRoute(req.path);
      res.status(503).json({
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: route
            ? `${route.service} is unavailable`
            : 'Upstream service unavailable',
          details: [error.message]
        }
      });
    }
  }
});

// Mounted at root so the original path (and body stream) is preserved.
app.use((req, res, next) => {
  const route = resolveRoute(req.path);
  if (!route) return next();
  return proxy(req, res, next);
});

app.use((req, res) => {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: 'Route not found', details: [req.path] }
  });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Internal gateway error', details: [err.message] }
  });
});

app.listen(PORT, () => {
  console.log(`API Gateway (Node.js) listening on ${PORT}`);
  console.log(`Registry: ${REGISTRY}`);
  for (const route of describeRoutes()) {
    console.log(`  ${route.prefix.padEnd(20)} -> ${route.service}`);
  }
});
