const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const messageRoutes = require('./routes/messageRoutes');
const { connectDB } = require('./config/db');

const noSqlMiddleware = (req, res, next) => {
  const sanitize = (obj) => {
    if (!obj || typeof obj !== 'object') return;
    for (const key of Object.keys(obj)) {
      if (key.startsWith('$') || key.includes('.')) { delete obj[key]; continue; }
      sanitize(obj[key]);
    }
  };
  sanitize(req.body);
  sanitize(req.query);
  sanitize(req.params);
  next();
};

const app = express();
app.use(helmet());
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '20kb' }));
app.use(morgan('dev'));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 2000 }));
app.use(noSqlMiddleware);

app.get('/health', (req, res) => res.json({ status: 'UP', service: 'message-service' }));
app.use('/api/messages', messageRoutes);

app.use((req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found', details: [req.path] } }));
app.use((err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const code = err.code || 'INTERNAL_ERROR';
  const message = err.message || 'Internal server error';
  const details = err.details || [];
  if (statusCode >= 500) console.error(err);
  res.status(statusCode).json({ error: { code, message, details } });
});

module.exports = app;