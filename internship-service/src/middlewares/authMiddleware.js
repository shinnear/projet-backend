const jwt      = require('jsonwebtoken');
const ApiError = require('../utils/apiError');

/**
 * Auth middleware for internship-service.
 *
 * The API Gateway already verified the JWT and injected:
 *   x-user-id   → authenticated user's MongoDB _id
 *   x-user-role → authenticated user's role
 *
 * This middleware reads those headers and attaches req.user.
 * Falls back to direct JWT Bearer verification for local dev without gateway.
 */
function authMiddleware(req, res, next) {
  // ── Path 1: gateway-injected headers ─────────────────────────────
  const userId = req.headers['x-user-id'];
  const role   = req.headers['x-user-role'];

  if (userId && role) {
    req.user = { userId, role };
    return next();
  }

  // ── Path 2: direct JWT (local dev / testing) ──────────────────────
  const h     = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;

  if (!token) return next(new ApiError(401, 'UNAUTHORIZED', 'Missing token'));

  try {
    const d  = jwt.verify(token, process.env.JWT_SECRET);
    const id = d.userId || d.sub || d.id;
    if (!id || !d.role) return next(new ApiError(401, 'UNAUTHORIZED', 'Invalid payload'));
    req.user = { userId: id, role: d.role };
    next();
  } catch (e) {
    next(new ApiError(401, 'UNAUTHORIZED', 'Invalid token'));
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new ApiError(403, 'FORBIDDEN', 'Insufficient permissions'));
    }
    next();
  };
}

module.exports = { authMiddleware, requireRole };
