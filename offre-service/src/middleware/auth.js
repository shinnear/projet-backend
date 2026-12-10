/**
 * Auth middleware for offre-service.
 *
 * The API Gateway already verified the JWT and injected:
 *   x-user-id   ÔåÆ authenticated user's ID
 *   x-user-role ÔåÆ authenticated user's role
 *
 * This middleware reads those headers and attaches req.user.
 * For direct calls (testing without gateway), falls back to JWT verification.
 */
const jwt = require('jsonwebtoken');

const authMiddleware = (req, res, next) => {
  // Headers injected by the gateway
  const userId = req.headers['x-user-id'];
  const userRole = req.headers['x-user-role'];

  if (userId && userRole) {
    req.user = { id: userId, role: userRole };
    return next();
  }

  // Fallback: direct JWT verification (for local dev without gateway)
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentification requise' });
  }

  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: decoded.id, role: decoded.role };
    next();
  } catch {
    return res.status(401).json({ message: 'Token invalide ou expir├®' });
  }
};

/**
 * Verifies the SERVICE_TOKEN header for internal service-to-service calls.
 */
const serviceAuthMiddleware = (req, res, next) => {
  const token = req.headers['x-service-token'];
  if (!token || token !== process.env.SERVICE_TOKEN) {
    return res.status(403).json({ message: 'Acc├¿s interne refus├®' });
  }
  next();
};

/**
 * Restricts access to specific roles.
 */
const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ message: 'Acc├¿s refus├® : r├┤le insuffisant' });
  }
  next();
};

module.exports = { authMiddleware, serviceAuthMiddleware, authorize };