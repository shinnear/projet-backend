import { ApiError } from './services/apiClient.js';
import { ROLE_LABELS, logout } from './auth/session.js';

export const $ = (id) => document.getElementById(id);

export function clear(node) {
  while (node && node.firstChild) node.removeChild(node.firstChild);
}

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('fr-FR');
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('fr-FR');
}

const STATUS_CLASSES = {
  OPEN: '',
  CLOSED: 'closed',
  EXPIRED: 'warn',
  SUBMITTED: 'warn',
  SHORTLISTED: '',
  ACCEPTED: '',
  REJECTED: 'closed',
  WITHDRAWN: 'closed',
  DRAFT: 'warn',
  SENT: 'warn',
  SIGNED_BY_COMPANY: '',
  SIGNED_BY_STUDENT: '',
  ACTIVE: '',
  COMPLETED: '',
  CANCELLED: 'closed'
};

export function badge(status) {
  return el('span', 'badge ' + (STATUS_CLASSES[status] || ''), status);
}

export function logInto(node, message, payload) {
  if (!node) return;
  const line = `[${new Date().toLocaleTimeString('fr-FR')}] ${message}`;
  const details = payload === undefined ? '' : '\n' + JSON.stringify(payload, null, 2);
  node.textContent = line + details + '\n\n' + node.textContent;
}

export function reportError(node, context, error) {
  if (error instanceof ApiError) {
    logInto(node, `${context} → ${error.status} ${error.code}`, {
      message: error.message,
      details: error.details
    });
  } else {
    logInto(node, `${context} → erreur`, { message: error.message });
  }
}

/** Fills the shared top bar and wires the logout button. */
export function mountShell(session, { subtitle } = {}) {
  const name = $('userName');
  const role = $('userRole');
  if (name) name.textContent = session.name || session.userId;
  if (role) role.textContent = ROLE_LABELS[session.role] || session.role;

  const subtitleNode = $('pageSubtitle');
  if (subtitleNode && subtitle) subtitleNode.textContent = subtitle;

  const logoutBtn = $('logoutBtn');
  if (logoutBtn) logoutBtn.addEventListener('click', logout);

  const year = $('year');
  if (year) year.textContent = String(new Date().getFullYear());
}

export function statCard(label, value, hint) {
  const card = el('div', 'stat');
  card.appendChild(el('span', 'stat-label', label));
  card.appendChild(el('strong', 'stat-value', String(value)));
  if (hint) card.appendChild(el('span', 'stat-hint', hint));
  return card;
}

export function emptyState(message) {
  return el('div', 'empty', message);
}

/** Small helper to run an action with a busy button state. */
export async function withBusy(button, action) {
  if (!button) return action();
  const label = button.textContent;
  button.disabled = true;
  button.textContent = '…';
  try {
    return await action();
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}
