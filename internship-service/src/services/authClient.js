const axios = require('axios');
const { getServiceUrl } = require('./discoveryClient');
const ApiError = require('../utils/apiError');

/**
 * Looks up a user in the auth service.
 * Returns the user object, or null when the account does not exist (404).
 * Throws 503 only for a real transport / server failure.
 */
async function getUser(userId) {
  let base;
  try {
    base = await getServiceUrl('AUTH-SERVICE');
  } catch (error) {
    throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Auth service unavailable');
  }

  try {
    const res = await axios.get(`${base}/api/users/${encodeURIComponent(userId)}`, {
      timeout: 3000,
      validateStatus: () => true
    });
    if (res.status === 404) return null;
    if (res.status >= 400) {
      throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Auth service unavailable');
    }
    return res.data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Auth service unavailable');
  }
}

module.exports = { getUser };
