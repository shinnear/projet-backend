require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const morgan  = require('morgan');

const authMiddleware = require('./middleware/auth');
const proxyRouter    = require('./routes/proxy');
const { register }   = require('./config/consul');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── 1. Logger ────────────────────────────────────────────────────────
app.use(morgan('dev'));
app.use(cors());

// ── 2. Gateway health (public, no auth, no proxy) ───────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'UP', service: 'api-gateway' });
});

// ── 3. JWT validation ────────────────────────────────────────────────
// Verifies Bearer token, injects x-user-id / x-user-role for services.
// Public routes (register, login, forgot/reset password) bypass this.
app.use(authMiddleware);

// ── 4. Dynamic Consul proxy ──────────────────────────────────────────
// Each request resolves a healthy service instance from Consul at runtime.
// Body parsing is intentionally NOT added before the proxy — parsing the
// stream here would prevent http-proxy-middleware from forwarding the body.
// fixRequestBody in proxy.js re-attaches it when needed.
app.use('/', proxyRouter);

// ── 5. 404 fallback ──────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} introuvable` });
});

// ── 6. Error handler (Consul discovery failures → 503) ───────────────
// Catches errors thrown by resolve() when no healthy instance exists.
// Network-level proxy errors are handled inline in proxy.js (→ 502).
app.use((err, req, res, next) => {
  const isNoInstance = err.message && err.message.startsWith('Aucune instance saine');
  const status = isNoInstance ? 503 : 502;
  console.error('[gateway]', err.message);
  if (!res.headersSent) {
    res.status(status).json({ error: err.message });
  }
});

// ── Start ────────────────────────────────────────────────────────────
app.listen(PORT, '0.0.0.0', async () => {
  console.log(`[api-gateway] Running on port ${PORT}`);
  console.log(`[api-gateway] Consul host: ${process.env.CONSUL_HOST || 'consul'}:${process.env.CONSUL_PORT || 8500}`);
  await register('api-gateway', PORT);
});
