import { $, logInto } from '../ui.js';
import { authService } from '../services/authService.js';
import { redirectIfAuthenticated, dashboardFor } from '../auth/session.js';
import { API_BASE } from '../config.js';

redirectIfAuthenticated();

const form = $('loginForm');
const errorBox = $('loginError');
const submit = $('loginSubmit');
const hint = $('apiHint');
if (hint) hint.textContent = API_BASE;

function showError(message) {
  errorBox.textContent = message;
  errorBox.classList.add('visible');
}

function clearError() {
  errorBox.textContent = '';
  errorBox.classList.remove('visible');
}

async function login(email, password) {
  clearError();
  submit.disabled = true;
  submit.textContent = 'Connexion…';

  try {
    const data = await authService.login(email, password);
    window.location.replace(afterLoginTarget(data.user.role));
  } catch (error) {
    if (error.code === 'INVALID_CREDENTIALS' || error.status === 401) {
      showError('Email ou mot de passe incorrect.');
    } else if (error.status === 503) {
      showError('Le service d’authentification est indisponible. Réessayez dans un instant.');
    } else {
      showError(error.message || 'Connexion impossible.');
    }
    submit.disabled = false;
    submit.textContent = 'Se connecter';
  }
}

/**
 * Honours ?next= only when it belongs to the role that just logged in,
 * otherwise sends the user to their own dashboard.
 */
function afterLoginTarget(role) {
  const next = new URLSearchParams(window.location.search).get('next');
  const dashboard = dashboardFor(role);
  if (!next || !next.startsWith('/') || next.startsWith('//')) return dashboard;

  const path = next.split('?')[0];
  const ownPages = {
    EMPLOYER: ['/employer.html'],
    STUDENT: ['/student.html'],
    ADMIN: ['/admin.html']
  }[role] || [];

  return ownPages.includes(path) ? next : dashboard;
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const email = $('email').value.trim();
  const password = $('password').value;

  if (!email || !password) {
    showError('Renseignez votre email et votre mot de passe.');
    return;
  }
  login(email, password);
});

document.querySelectorAll('[data-demo-email]').forEach((button) => {
  button.addEventListener('click', () => {
    $('email').value = button.dataset.demoEmail;
    $('password').value = button.dataset.demoPassword;
    login(button.dataset.demoEmail, button.dataset.demoPassword);
  });
});
