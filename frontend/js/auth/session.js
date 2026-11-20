import { getToken, setToken } from '../services/apiClient.js';

export const ROLE_LABELS = {
  EMPLOYER: 'Employeur',
  STUDENT: 'Étudiant',
  ADMIN: 'Administrateur'
};

/** Base64url JWT payload -> UTF-8 safe JSON (atob alone would mangle accents). */
export function decodeToken(token) {
  try {
    const part = token.split('.')[1];
    const normalized = part.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(normalized);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

/** Returns { token, userId, role, name, email } or null when absent/expired. */
export function getSession() {
  const token = getToken();
  if (!token) return null;

  const payload = decodeToken(token);
  if (!payload || !payload.exp || payload.exp * 1000 <= Date.now()) {
    setToken('');
    return null;
  }

  return {
    token,
    userId: payload.userId || payload.sub,
    role: payload.role,
    name: payload.name || payload.email || payload.userId || payload.sub,
    email: payload.email || ''
  };
}

export function dashboardFor(role) {
  if (role === 'EMPLOYER') return '/employer.html';
  if (role === 'ADMIN') return '/admin.html';
  return '/student.html';
}

/**
 * Guards a page. Redirects to the login page (or to the right dashboard when
 * the role does not match) and returns null in that case.
 */
export function requireRole(...roles) {
  const session = getSession();

  if (!session) {
    const next = encodeURIComponent(window.location.pathname);
    window.location.replace(`/login.html?next=${next}`);
    return null;
  }

  if (roles.length && !roles.includes(session.role)) {
    window.location.replace(dashboardFor(session.role));
    return null;
  }

  return session;
}

export function redirectIfAuthenticated() {
  const session = getSession();
  if (session) window.location.replace(dashboardFor(session.role));
}

export function logout() {
  setToken('');
  window.location.replace('/login.html');
}
