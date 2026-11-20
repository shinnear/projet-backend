/**
 * API base URL.
 * By default the UI talks to its own origin, and the frontend server proxies
 * /api to the gateway. Override with ?api=http://localhost:8081 if needed.
 */
const params = new URLSearchParams(window.location.search);
export const API_BASE = params.get('api') || window.location.origin;
export const TOKEN_STORAGE_KEY = 'greenjob.token';
