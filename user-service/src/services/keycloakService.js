/**
 * keycloakService.js
 *
 * Thin wrapper around Keycloak's Admin REST API and token endpoint.
 * All calls are fire-and-forget from the perspective of user-service —
 * if Keycloak is unavailable, registration/login still succeeds with
 * the internal JWT.  Any Keycloak failure is logged and swallowed.
 *
 * Environment variables consumed:
 *   KEYCLOAK_URL             e.g. http://keycloak:8080
 *   KEYCLOAK_REALM           e.g. greenjob
 *   KEYCLOAK_CLIENT_ID       e.g. greenjob-api
 *   KEYCLOAK_CLIENT_SECRET   e.g. greenjob-api-secret
 *   KEYCLOAK_ADMIN           Keycloak bootstrap admin username
 *   KEYCLOAK_ADMIN_PASSWORD  Keycloak bootstrap admin password
 */

const axios = require('axios');

const BASE        = () => process.env.KEYCLOAK_URL          || 'http://keycloak:8080';
const REALM       = () => process.env.KEYCLOAK_REALM         || 'greenjob';
const CLIENT_ID   = () => process.env.KEYCLOAK_CLIENT_ID     || 'greenjob-api';
const CLIENT_SEC  = () => process.env.KEYCLOAK_CLIENT_SECRET || 'greenjob-api-secret';
const ADMIN_USER  = () => process.env.KEYCLOAK_ADMIN          || 'admin';
const ADMIN_PASS  = () => process.env.KEYCLOAK_ADMIN_PASSWORD || 'admin';

// ── Admin token (master realm) ───────────────────────────────────────────────

/**
 * Obtains a short-lived admin access token from the master realm.
 * Used to call the Keycloak Admin REST API.
 */
async function getAdminToken() {
  const url = `${BASE()}/realms/master/protocol/openid-connect/token`;
  const params = new URLSearchParams({
    grant_type: 'password',
    client_id:  'admin-cli',
    username:   ADMIN_USER(),
    password:   ADMIN_PASS(),
  });

  const { data } = await axios.post(url, params.toString(), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    timeout: 8000,
  });

  return data.access_token;
}

// ── User management ──────────────────────────────────────────────────────────

/**
 * Creates a user in the greenjob realm.
 * Also assigns the matching realm role and stores the MongoDB _id
 * + role as custom attributes so the gateway can resolve identity
 * from a Keycloak token without hitting MongoDB.
 *
 * @param {object} opts
 * @param {string} opts.mongoId   - MongoDB _id of the user
 * @param {string} opts.email
 * @param {string} opts.firstName - prenom
 * @param {string} opts.lastName  - nom
 * @param {string} opts.password  - plain-text (Keycloak hashes it)
 * @param {string} opts.role      - candidat | recruteur | formateur | superadmin
 * @returns {Promise<string>} Keycloak user ID (UUID)
 */
async function createKeycloakUser({ mongoId, email, firstName, lastName, password, role }) {
  const adminToken = await getAdminToken();
  const baseUrl    = `${BASE()}/admin/realms/${REALM()}`;
  const headers    = { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' };

  // 1. Create user
  await axios.post(
    `${baseUrl}/users`,
    {
      username:  email,
      email,
      firstName,
      lastName,
      enabled:   true,
      emailVerified: true,
      credentials: [{ type: 'password', value: password, temporary: false }],
      attributes: {
        greenjob_id:   [mongoId],
        greenjob_role: [role],
      },
    },
    { headers, timeout: 8000 }
  );

  // 2. Fetch the newly created user's Keycloak ID
  const { data: users } = await axios.get(
    `${baseUrl}/users?email=${encodeURIComponent(email)}&exact=true`,
    { headers, timeout: 8000 }
  );
  if (!users.length) throw new Error('Keycloak user created but not found in lookup');
  const kcUserId = users[0].id;

  // 3. Assign the matching realm role
  const { data: roles } = await axios.get(`${baseUrl}/roles`, { headers, timeout: 8000 });
  const roleObj = roles.find((r) => r.name === role);
  if (roleObj) {
    await axios.post(
      `${baseUrl}/users/${kcUserId}/role-mappings/realm`,
      [roleObj],
      { headers, timeout: 8000 }
    );
  }

  return kcUserId;
}

/**
 * Obtains Keycloak access + refresh tokens for a user using
 * the Resource Owner Password Credentials (direct access grant) flow.
 *
 * @param {string} email
 * @param {string} password  plain-text
 * @returns {Promise<{ access_token, refresh_token, expires_in }>}
 */
async function loginKeycloakUser(email, password) {
  const url = `${BASE()}/realms/${REALM()}/protocol/openid-connect/token`;
  const params = new URLSearchParams({
    grant_type:    'password',
    client_id:     CLIENT_ID(),
    client_secret: CLIENT_SEC(),
    username:      email,
    password,
    scope:         'openid profile email',
  });

  const { data } = await axios.post(url, params.toString(), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    timeout: 8000,
  });

  return {
    access_token:  data.access_token,
    refresh_token: data.refresh_token,
    expires_in:    data.expires_in,
  };
}

/**
 * Deletes a Keycloak user by email.
 * Called when MongoDB user creation fails after Keycloak creation
 * to keep both stores in sync.
 *
 * @param {string} email
 */
async function deleteKeycloakUser(email) {
  const adminToken = await getAdminToken();
  const baseUrl    = `${BASE()}/admin/realms/${REALM()}`;
  const headers    = { Authorization: `Bearer ${adminToken}` };

  const { data: users } = await axios.get(
    `${baseUrl}/users?email=${encodeURIComponent(email)}&exact=true`,
    { headers, timeout: 8000 }
  );
  if (!users.length) return; // already gone

  await axios.delete(`${baseUrl}/users/${users[0].id}`, { headers, timeout: 8000 });
}

/**
 * Updates the greenjob_role attribute and realm role mapping
 * when a user's role is changed via the backoffice.
 *
 * @param {string} email
 * @param {string} newRole
 */
async function updateKeycloakRole(email, newRole) {
  const adminToken = await getAdminToken();
  const baseUrl    = `${BASE()}/admin/realms/${REALM()}`;
  const headers    = { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' };

  const { data: users } = await axios.get(
    `${baseUrl}/users?email=${encodeURIComponent(email)}&exact=true`,
    { headers, timeout: 8000 }
  );
  if (!users.length) return;
  const kcUserId = users[0].id;

  // Update attribute
  await axios.put(
    `${baseUrl}/users/${kcUserId}`,
    { attributes: { ...users[0].attributes, greenjob_role: [newRole] } },
    { headers, timeout: 8000 }
  );

  // Remove all existing realm roles and add the new one
  const { data: currentRoles } = await axios.get(
    `${baseUrl}/users/${kcUserId}/role-mappings/realm`,
    { headers, timeout: 8000 }
  );
  if (currentRoles.length) {
    await axios.delete(`${baseUrl}/users/${kcUserId}/role-mappings/realm`, {
      headers,
      data: currentRoles,
      timeout: 8000,
    });
  }

  const { data: allRoles } = await axios.get(`${baseUrl}/roles`, { headers, timeout: 8000 });
  const roleObj = allRoles.find((r) => r.name === newRole);
  if (roleObj) {
    await axios.post(
      `${baseUrl}/users/${kcUserId}/role-mappings/realm`,
      [roleObj],
      { headers, timeout: 8000 }
    );
  }
}

module.exports = {
  createKeycloakUser,
  loginKeycloakUser,
  deleteKeycloakUser,
  updateKeycloakRole,
};
