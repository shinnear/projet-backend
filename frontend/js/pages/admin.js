import { $, clear, el, badge, formatDate, logInto, reportError, mountShell, statCard, emptyState } from '../ui.js';
import { requireRole } from '../auth/session.js';
import { internshipService } from '../services/internshipService.js';
import { applicationService } from '../services/applicationService.js';
import { agreementService } from '../services/agreementService.js';
import { Application } from '../models/Application.js?v=2';

const session = requireRole('ADMIN');
if (session) init(session);

function init(currentUser) {
  mountShell(currentUser, {
    subtitle: 'Supervisez les offres, candidatures, conventions et l’état des microservices.'
  });

  const state = {
    offers: [],
    applications: [],
    agreements: [],
    services: {},
    routes: []
  };

  async function fetchJson(path) {
    const response = await fetch(path);
    const data = await response.json();
    if (!response.ok) {
      throw new Error((data.error && data.error.message) || `HTTP ${response.status}`);
    }
    return data;
  }

  // ---------------------------------------------------------------- services
  async function loadServices() {
    try {
      state.services = await fetchJson('/gateway/services');
      renderServices();
      renderStats();
      logInto($('log'), 'Registre chargé', { services: Object.keys(state.services).length });
    } catch (error) {
      reportError($('log'), 'Chargement du registre', error);
    }
  }

  function renderServices() {
    const container = $('services');
    clear(container);

    const entries = Object.entries(state.services);
    if (!entries.length) {
      container.appendChild(emptyState('Aucun service enregistré.'));
      return;
    }

    entries.forEach(([name, instances]) => {
      const card = el('div', 'service-card');
      const header = el('div', 'service-header');
      header.appendChild(el('strong', '', name));
      header.appendChild(el('span', 'badge', `${instances.length} instance(s)`));
      card.appendChild(header);

      instances.forEach((instance) => {
        const row = el('div', 'service-row');
        row.appendChild(el('code', '', `${instance.host}:${instance.port}`));
        row.appendChild(el('span', instance.status === 'UP' ? 'badge' : 'badge closed', instance.status));
        card.appendChild(row);
      });

      container.appendChild(card);
    });
  }

  async function loadRoutes() {
    try {
      const payload = await fetchJson('/gateway/routes');
      state.routes = payload.routes || [];
      renderRoutes();
      logInto($('log'), 'Routes de la gateway chargées', { total: state.routes.length });
    } catch (error) {
      reportError($('log'), 'Chargement des routes', error);
    }
  }

  function renderRoutes() {
    const container = $('routes');
    clear(container);

    if (!state.routes.length) {
      container.appendChild(emptyState('Aucune route.'));
      return;
    }

    state.routes.forEach((route) => {
      const row = el('div', 'route-row');
      row.appendChild(el('code', '', route.prefix));
      row.appendChild(el('span', 'route-target', route.service));
      row.appendChild(
        el('span', route.requiresAuth ? 'badge warn' : 'badge', route.requiresAuth ? 'JWT' : 'Public')
      );
      container.appendChild(row);
    });
  }

  // ---------------------------------------------------------------- offers
  async function loadOffers() {
    try {
      state.offers = await internshipService.list({ limit: 50 });
      renderOffers();
      renderStats();
      logInto($('log'), `Offres chargées : ${state.offers.length}`);
    } catch (error) {
      reportError($('log'), 'Chargement des offres', error);
    }
  }

  function renderOffers() {
    const container = $('allOffers');
    clear(container);

    if (!state.offers.length) {
      container.appendChild(emptyState('Aucune offre.'));
      return;
    }

    state.offers.forEach((offer) => {
      const card = el('div', 'card');

      const header = el('h3');
      header.appendChild(document.createTextNode(offer.title || '(sans titre) '));
      header.appendChild(badge(offer.status));
      card.appendChild(header);

      card.appendChild(el('p', '', `Employeur : ${offer.employerId} · Entreprise : ${offer.companyId}`));
      card.appendChild(el('p', '', `${offer.metier ? `Métier : ${offer.metier} · ` : ''}${offer.type} · ${offer.region || '—'} · ${offer.places} place(s)`));
      card.appendChild(el('p', '', `Date limite : ${formatDate(offer.deadline)}`));
      card.appendChild(el('code', '', offer.id));

      const actions = el('div', 'actions');

      if (offer.status === 'OPEN') {
        const closeBtn = el('button', 'small secondary', 'Fermer');
        closeBtn.addEventListener('click', async () => {
          try {
            const updated = await internshipService.close(offer.id);
            logInto($('log'), 'Offre fermée', { id: updated.id, status: updated.status });
            await loadOffers();
          } catch (error) {
            reportError($('log'), 'Fermeture de l’offre', error);
          }
        });
        actions.appendChild(closeBtn);
      }

      const deleteBtn = el('button', 'small danger', 'Supprimer');
      deleteBtn.addEventListener('click', async () => {
        if (!window.confirm(`Supprimer « ${offer.title} » ?`)) return;
        try {
          await internshipService.remove(offer.id);
          logInto($('log'), 'Offre supprimée', { id: offer.id });
          await loadOffers();
        } catch (error) {
          reportError($('log'), 'Suppression de l’offre', error);
        }
      });
      actions.appendChild(deleteBtn);

      card.appendChild(actions);
      container.appendChild(card);
    });
  }

  // ---------------------------------------------------------- applications
  async function loadApplications() {
    try {
      const payload = await applicationService.all({ limit: 50 });
      state.applications = Application.listFromJson(payload);
      renderApplications();
      renderStats();
      logInto($('log'), `Candidatures chargées : ${state.applications.length}`);
    } catch (error) {
      reportError($('log'), 'Chargement des candidatures', error);
    }
  }

  function renderApplications() {
    const container = $('allApplications');
    clear(container);

    if (!state.applications.length) {
      container.appendChild(emptyState('Aucune candidature.'));
      return;
    }

    state.applications.forEach((application) => {
      const card = el('div', 'card');

      const header = el('h3');
      header.appendChild(document.createTextNode(`Étudiant ${application.studentId} `));
      header.appendChild(badge(application.status));
      card.appendChild(header);

      card.appendChild(el('p', '', `Offre : ${application.internshipId}`));
      if (application.fullName) card.appendChild(el('p', '', `Nom : ${application.fullName}`));
      card.appendChild(el('p', '', `${application.school || '—'} · ${application.level || '—'}${application.specialty ? ' · ' + application.specialty : ''}`));
      if (application.phone || application.email) {
        card.appendChild(el('p', '', `Contact : ${application.phone || '—'}${application.email ? ' · ' + application.email : ''}`));
      }
      card.appendChild(el('code', '', application.id));

      const actions = el('div', 'actions');

      if (application.cvUrl) {
        const cvLink = el('a', 'small-link', 'CV');
        cvLink.href = application.cvUrl;
        cvLink.target = '_blank';
        cvLink.rel = 'noopener noreferrer';
        actions.appendChild(cvLink);
      }

      if (application.coverLetterUrl) {
        const letterLink = el('a', 'small-link', 'Lettre (PDF)');
        letterLink.href = application.coverLetterUrl;
        letterLink.target = '_blank';
        letterLink.rel = 'noopener noreferrer';
        actions.appendChild(letterLink);
      }

      if (application.status === 'SUBMITTED') {
        actions.appendChild(adminStatusButton(application, 'SHORTLISTED', 'Retenir'));
      }
      if (application.status === 'SHORTLISTED') {
        actions.appendChild(adminStatusButton(application, 'ACCEPTED', 'Accepter'));
      }
      if (application.status === 'SUBMITTED' || application.status === 'SHORTLISTED') {
        actions.appendChild(adminStatusButton(application, 'REJECTED', 'Refuser', 'danger'));
      }

      if (actions.childNodes.length) card.appendChild(actions);
      container.appendChild(card);
    });
  }

  function adminStatusButton(application, status, label, className = '') {
    const button = el('button', `small ${className}`.trim(), label);
    button.addEventListener('click', async () => {
      try {
        const updated = await applicationService.updateStatus(application.id, status);
        logInto($('log'), `Candidature ${updated.status}`, { id: updated.id });
        await loadApplications();
        await loadOffers();
        await loadAgreements();
      } catch (error) {
        reportError($('log'), 'Mise à jour de la candidature', error);
      }
    });
    return button;
  }

  // ---------------------------------------------------------- agreements
  async function loadAgreements() {
    try {
      state.agreements = await agreementService.list({ limit: 50 });
      renderAgreements();
      renderStats();
      logInto($('log'), `Conventions chargées : ${state.agreements.length}`);
    } catch (error) {
      reportError($('log'), 'Chargement des conventions', error);
    }
  }

  function renderAgreements() {
    const container = $('allAgreements');
    clear(container);

    if (!state.agreements.length) {
      container.appendChild(emptyState('Aucune convention.'));
      return;
    }

    state.agreements.forEach((agreement) => {
      const card = el('div', 'card');

      const header = el('h3');
      header.appendChild(document.createTextNode(`Convention · étudiant ${agreement.studentId} `));
      header.appendChild(badge(agreement.status));
      card.appendChild(header);

      card.appendChild(el('p', '', `Entreprise : ${agreement.companyId}`));
      card.appendChild(el('p', '', `Signée entreprise : ${agreement.isSignedByCompany ? 'oui' : 'non'}`));
      card.appendChild(el('p', '', `Signée étudiant : ${agreement.isSignedByStudent ? 'oui' : 'non'}`));
      card.appendChild(el('code', '', agreement.id));

      const actions = el('div', 'actions');

      if (agreement.canBeSent) {
        actions.appendChild(
          agreementActionButton(agreement, 'Envoyer', () => agreementService.send(agreement.id))
        );
      }
      if (agreement.status === 'SENT' || agreement.status === 'SIGNED_BY_STUDENT') {
        actions.appendChild(
          agreementActionButton(agreement, 'Signer (entreprise)', () => agreementService.sign(agreement.id, 'company'))
        );
      }
      if (agreement.status === 'SENT' || agreement.status === 'SIGNED_BY_COMPANY') {
        actions.appendChild(
          agreementActionButton(agreement, 'Signer (étudiant)', () => agreementService.sign(agreement.id, 'student'))
        );
      }
      if (agreement.canBeCancelled) {
        actions.appendChild(
          agreementActionButton(agreement, 'Annuler', () => agreementService.cancel(agreement.id), 'danger')
        );
      }

      if (actions.childNodes.length) card.appendChild(actions);
      container.appendChild(card);
    });
  }

  function agreementActionButton(agreement, label, action, className = '') {
    const button = el('button', `small ${className}`.trim(), label);
    button.addEventListener('click', async () => {
      try {
        const updated = await action();
        logInto($('log'), `${label} OK`, { id: updated.id, status: updated.status });
        await loadAgreements();
      } catch (error) {
        reportError($('log'), label, error);
      }
    });
    return button;
  }

  // -------------------------------------------------------------- stats
  function renderStats() {
    const container = $('stats');
    clear(container);
    container.appendChild(statCard('Offres', state.offers.length));
    container.appendChild(statCard('Candidatures', state.applications.length));
    container.appendChild(statCard('Conventions', state.agreements.length));
    container.appendChild(statCard('Services UP', Object.keys(state.services).length));
  }

  // -------------------------------------------------------------- wiring
  $('refreshServices').addEventListener('click', loadServices);
  $('refreshRoutes').addEventListener('click', loadRoutes);
  $('refreshOffers').addEventListener('click', loadOffers);
  $('refreshApplications').addEventListener('click', loadApplications);
  $('refreshAgreements').addEventListener('click', loadAgreements);
  $('clearLog').addEventListener('click', () => {
    $('log').textContent = '';
  });

  loadServices();
  loadRoutes();
  loadOffers();
  loadApplications();
  loadAgreements();
}
