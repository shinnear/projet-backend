const express = require('express');
const cors    = require('cors');
const morgan  = require('morgan');

const domaineRoutes          = require('./routes/domaineRoutes');
const microprojetRoutes      = require('./routes/microprojetRoutes');
const categorieLocalRoutes   = require('./routes/categorieLocalRoutes');
const microprojetLocalRoutes = require('./routes/microprojetLocalRoutes');
const { authMiddleware }     = require('./middleware/auth');

const app = express();

app.use(cors());
app.use(morgan('dev'));
app.use(express.json());

// Consul health check — reflects real MongoDB connection state
app.get('/health', (req, res) => {
  const ok = require('mongoose').connection.readyState === 1;
  res.status(ok ? 200 : 503).json({ status: ok ? 'UP' : 'DOWN', service: 'microprojet-service' });
});

// ── Main routes (original team, auth-protected) ───────────────────
// Gateway strips /api before forwarding, so these are reached at:
//   /domaines      ← gateway: /api/domaines
//   /microprojets  ← gateway: /api/microprojets
app.use('/', domaineRoutes);
app.use('/', microprojetRoutes);

// ── Additional routes (categories + extended microprojet features) ─
// Also auth-protected. Mounted without /api prefix to match gateway routing.
// Gateway: /api/categories  → service: /categories
// Gateway: /api/microprojets/recherche, /tri, etc. → service: /microprojets/...
app.use('/categories',  authMiddleware, categorieLocalRoutes);
app.use('/microprojets', authMiddleware, microprojetLocalRoutes);

// 404
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({ message: err.message || 'Internal server error' });
});

module.exports = app;
