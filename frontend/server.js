/**
 * Frontend dev server.
 * - serves the static UI
 * - proxies /api/* to the gateway (no CORS problem, no hardcoded host in the UI)
 * - proxies /health and /gateway/* so the UI can inspect the gateway and registry
 */
const path = require('path');
const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');

const app = express();
const PORT = Number(process.env.PORT || 5173);
const GATEWAY_URL = process.env.GATEWAY_URL || 'http://localhost:8081';
const ROOT = __dirname;

app.disable('x-powered-by');

const proxyOptions = {
  target: GATEWAY_URL,
  changeOrigin: true,
  xfwd: true,
  on: {
    error: (error, req, res) => {
      if (res.headersSent) return;
      res.status(503).json({
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: 'Gateway unavailable',
          details: [error.message]
        }
      });
    }
  }
};

// /api/... -> gateway (/api prefix restored, it is stripped by the mount)
app.use(
  '/api',
  createProxyMiddleware({
    ...proxyOptions,
    pathRewrite: (requestPath) => `/api${requestPath}`
  })
);

// Fichiers téléversés (PDF) : /uploads/xxx.pdf -> gateway -> internship-service.
const uploadsProxy = createProxyMiddleware(proxyOptions);
app.use((req, res, next) => {
  if (req.path.startsWith('/uploads/')) return uploadsProxy(req, res, next);
  next();
});

// Health of the frontend server itself (declared before the gateway proxy).
app.get('/frontend/health', (req, res) => {
  res.json({ status: 'UP', service: 'frontend', gateway: GATEWAY_URL });
});

// Gateway introspection: /health and /gateway/* keep their original path.
const gatewayProxy = createProxyMiddleware(proxyOptions);
app.use((req, res, next) => {
  if (req.path === '/health' || req.path.startsWith('/gateway/')) {
    return gatewayProxy(req, res, next);
  }
  next();
});

// Pas de cache sur les pages/scripts : évite qu'un ancien student.js resté
// en mémoire dans le navigateur continue à renvoyer des erreurs après un déploiement.
app.use(
  express.static(ROOT, {
    extensions: ['html'],
    setHeaders: (res, filePath) => {
      if (/\.(js|css|html)$/i.test(filePath)) res.setHeader('Cache-Control', 'no-store');
    }
  })
);

app.get('*', (req, res) => {
  res.sendFile(path.join(ROOT, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Frontend on http://localhost:${PORT} (proxy /api, /health, /gateway -> ${GATEWAY_URL})`);
});
