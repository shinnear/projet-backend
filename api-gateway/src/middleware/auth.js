const jwt   = require('jsonwebtoken');
const axios = require('axios');
const crypto = require('crypto');

/**
 * Public routes that bypass ALL token validation.
 */
const PUBLIC_ROUTES = [
  { method: 'POST', path: '/api/auth/register'       },
  { method: 'POST', path: '/api/auth/login'          },
  { method: 'POST', path: '/api/auth/forgot-password' },
  { method: 'POST', path: '/api/auth/reset-password'  },
  { method: 'GET',  path: '/health'                  },
];

const isPublic = (method, path) =>
  PUBLIC_ROUTES.some((r) => r.method === method && path.startsWith(r.path));

// ── JWKS cache ───────────────────────────────────────────────────────────────
// Keys are fetched once from Keycloak and cached for 10 minutes.
// A failed fetch is also cached (empty array) for 30 s to avoid hammering KC.
const CACHE_TTL_MS       = 10 * 60 * 1000; // 10 min — normal refresh
const CACHE_ERR_TTL_MS   =      30 * 1000; // 30 s  — after a fetch error
let   jwksCache          = null;  // { keys: [...], fetchedAt: Date.now() }

const kcBase  = () => process.env.KEYCLOAK_URL   || 'http://keycloak:8080';
const kcRealm = () => process.env.KEYCLOAK_REALM || 'greenjob';
const jwksUrl = () => `${kcBase()}/realms/${kcRealm()}/protocol/openid-connect/certs`;

/**
 * Returns the cached JWKS key array, refreshing if stale.
 * Never throws — returns [] when Keycloak is unreachable.
 */
async function getJwksKeys() {
  if (jwksCache) {
    const age = Date.now() - jwksCache.fetchedAt;
    const ttl = jwksCache.error ? CACHE_ERR_TTL_MS : CACHE_TTL_MS;
    if (age < ttl) return jwksCache.keys;
  }
  try {
    const { data } = await axios.get(jwksUrl(), { timeout: 5000 });
    jwksCache = { keys: data.keys || [], fetchedAt: Date.now(), error: false };
  } catch (e) {
    console.error('[gateway] JWKS fetch failed:', e.message);
    jwksCache = { keys: [], fetchedAt: Date.now(), error: true };
  }
  return jwksCache.keys;
}

/**
 * Converts a JWK RSA public key object into a PEM string that
 * jsonwebtoken can use to verify an RS256 token.
 */
function jwkToPem(jwk) {
  // Build a KeyObject from the JWK using Node's built-in crypto
  const keyObj = crypto.createPublicKey({ key: jwk, format: 'jwk' });
  return keyObj.export({ type: 'spki', format: 'pem' });
}

/**
 * Verify a Keycloak RS256 access token against the JWKS.
 * Returns the decoded payload or null.
 */
async function verifyKeycloakToken(token) {
  // Peek at the header to find the kid
  let header;
  try {
    const [rawHeader] = token.split('.');
    header = JSON.parse(Buffer.from(rawHeader, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  const keys = await getJwksKeys();
  if (!keys.length) return null;

  // Match by kid if present, otherwise try all RSA keys
  const candidates = header.kid
    ? keys.filter((k) => k.kid === header.kid && k.kty === 'RSA')
    : keys.filter((k) => k.kty === 'RSA');

  for (const jwk of candidates) {
    try {
      const pem     = jwkToPem(jwk);
      const decoded = jwt.verify(token, pem, { algorithms: ['RS256'] });
      return decoded;
    } catch {
      // wrong key or invalid sig — try the next candidate
    }
  }
  return null;
}

/**
 * Extract identity from a Keycloak payload and normalise it to the
 * same { id, role } shape that downstream services expect.
 *
 * Priority for role:
 *   1. greenjob_role attribute  (set by keycloakService on user creation)
 *   2. First entry in realm_roles that matches one of our four roles
 *   3. 'candidat' as default
 */
function identityFromKeycloakPayload(payload) {
  const KNOWN_ROLES = new Set(['candidat', 'recruteur', 'formateur', 'superadmin']);

  let role = payload.greenjob_role || null;
  if (!role) {
    const realmRoles = payload.realm_roles || payload.roles || [];
    role = realmRoles.find((r) => KNOWN_ROLES.has(r)) || 'candidat';
  }

  // greenjob_id attribute holds the MongoDB _id written at user creation
  const id = payload.greenjob_id || payload.sub;

  return { id, role };
}

// ── Main middleware ───────────────────────────────────────────────────────────

const authMiddleware = async (req, res, next) => {
  if (isPublic(req.method, req.path)) return next();

  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      message: 'Authentification requise. Fournissez un token Bearer.',
    });
  }

  const token = authHeader.split(' ')[1];

  // ── Path 1: internal JWT (HS256, signed with JWT_SECRET) ─────────────────
  // Tried first — no network call needed.
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.headers['x-user-id']   = decoded.id;
    req.headers['x-user-role'] = decoded.role;
    req.headers['x-auth-source'] = 'internal';
    return next();
  } catch {
    // Not a valid internal JWT — fall through to Keycloak
  }

  // ── Path 2: Keycloak access token (RS256, verified via JWKS) ─────────────
  const kcPayload = await verifyKeycloakToken(token);
  if (kcPayload) {
    const { id, role } = identityFromKeycloakPayload(kcPayload);
    req.headers['x-user-id']     = id;
    req.headers['x-user-role']   = role;
    req.headers['x-auth-source'] = 'keycloak';
    return next();
  }

  // ── Neither path succeeded ───────────────────────────────────────────────
  return res.status(401).json({ message: 'Token invalide ou expiré' });
};

module.exports = authMiddleware;
