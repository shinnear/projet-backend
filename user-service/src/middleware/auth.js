const jwt = require('jsonwebtoken');

/**
 * Verifies the JWT from the Authorization header.
 * Supports both direct JWT (local dev) and gateway-injected headers.
 * Attaches req.user = { id, role } if valid.
 */
const authMiddleware = (req, res, next) => {
  // Check gateway-injected headers first
  const userId   = req.headers['x-user-id'];
  const userRole = req.headers['x-user-role'];
  if (userId && userRole) {
    req.user = { id: userId, role: userRole };
    return next();
  }

  // Fallback: direct JWT verification
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Token manquant ou invalide' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: decoded.id, role: decoded.role };
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Token invalide ou expiré' });
  }
};

/**
 * Verifies the SERVICE_TOKEN header for internal service-to-service calls.
 */
const serviceAuthMiddleware = (req, res, next) => {
  const token = req.headers['x-service-token'];
  if (!token || token !== process.env.SERVICE_TOKEN) {
    return res.status(403).json({ message: 'Accès interne refusé' });
  }
  next();
};

/**
 * Restricts access to specific roles.
 * Superadmin always passes through regardless of listed roles.
 * Usage: authorize('recruteur', 'formateur')
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Non authentifié' });
    }
    // Superadmin bypasses all role restrictions
    if (req.user.role === 'superadmin') return next();

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Accès refusé : rôle insuffisant' });
    }
    next();
  };
};

/**
 * Restricts access to superadmin only.
 */
const superadminOnly = (req, res, next) => {
  if (!req.user || req.user.role !== 'superadmin') {
    return res.status(403).json({ message: 'Accès réservé au superadmin' });
  }
  next();
};

module.exports = { authMiddleware, serviceAuthMiddleware, authorize, superadminOnly };
