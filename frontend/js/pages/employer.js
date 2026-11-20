import { $, clear, el, badge, formatDate, logInto, reportError, mountShell, statCard, emptyState, withBusy } from '../ui.js';
import { requireRole } from '../auth/session.js';
import { internshipService } from '../services/internshipService.js';
import { applicationService } from '../services/applicationService.js';
import { agreementService } from '../services/agreementService.js';
import { messageService } from '../services/messageService.js';
import { uploadService } from '../services/uploadService.js';
import { Internship } from '../models/Internship.js?v=3';
import { Application } from '../models/Application.js?v=2';

const session = requireRole('EMPLOYER');
if (session) init(session);

function init(currentUser) {
  mountShell(currentUser, {
    subtitle: 'Publiez vos offres, suivez les candidatures et gÃ©rez les conventions.'
  });

  const state = {
    offers: [],
    applications: [],
    agreements: [],
    selectedOffer: null,
    threads: [],
    selectedThread: null
  };

  // ---------------------------------------------------------------- offers
  async function loadOffers() {
    try {
      const offers = await internshipService.list({ limit: 50 });
      state.offers = offers.filter((offer) => offer.employerId === currentUser.userId);
      renderOffers();
      renderStats();
      logInto($('log'), `Offres chargÃ©es : ${state.offers.length}`);
    } catch (error) {
      reportError($('log'), 'Chargement des offres', error);
    }
  }

  function renderStats() {
    const container = $('stats');
    clear(container);
    container.appendChild(statCard('Offres', state.offers.length));
    container.appendChild(statCard('Ouvertes', state.offers.filter((offer) => offer.status === 'OPEN').length));
    container.appendChild(statCard('Places restantes', state.offers.reduce((sum, offer) => sum + offer.places, 0)));
    container.appendChild(statCard('Conventions', state.agreements.length));
  }

  function renderOffers() {
    const container = $('myOffers');
    clear(container);

    if (!state.offers.length) {
      container.appendChild(emptyState('Aucune offre. Publiez votre premiÃ¨re offre ci-dessus.'));
      return;
    }

    state.offers.forEach((offer) => {
      const card = el('div', 'card');

      const header = el('h3');
      header.appendChild(document.createTextNode(offer.title || '(sans titre) '));
      header.appendChild(badge(offer.status));
      card.appendChild(header);

      card.appendChild(el('p', '', `${offer.metier ? `MÃ©tier : ${offer.metier} Â· ` : ''}${offer.type} Â· ${offer.region || 'rÃ©gion ?'} Â· ${offer.places} place(s)`));
      card.appendChild(el('p', '', `Date limite : ${formatDate(offer.deadline)}`));
      if (offer.description) card.appendChild(el('p', '', offer.description));
      card.appendChild(el('code', '', offer.id));

      const actions = el('div', 'actions');

      const appsBtn = el('button', 'small', 'Candidatures');
      appsBtn.addEventListener('click', () => loadApplications(offer, appsBtn));
      actions.appendChild(appsBtn);

      if (offer.status === 'OPEN') {
        const closeBtn = el('button', 'small secondary', 'Fermer');
        closeBtn.addEventListener('click', () => closeOffer(offer));
        actions.appendChild(closeBtn);
      }

      const deleteBtn = el('button', 'small danger', 'Supprimer');
      deleteBtn.addEventListener('click', () => deleteOffer(offer));
      actions.appendChild(deleteBtn);

      card.appendChild(actions);
      container.appendChild(card);
    });
  }

  async function createOffer(event) {
    event.preventDefault();
    const deadlineInput = $('deadline').value;
    const internship = new Internship({
      title: $('title').value.trim(),
      metier: $('metier').value.trim(),
      type: $('type').value,
      places: Number($('places').value || 1),
      region: $('region').value.trim(),
      durationMonths: Number($('durationMonths').value || 0),
      description: $('description').value.trim(),
      deadline: deadlineInput
        ? new Date(`${deadlineInput}T23:59:59`).toISOString()
        : new Date(Date.now() + 30 * 86400000).toISOString()
    });

    if (!internship.title) {
      logInto($('log'), 'CrÃ©ation refusÃ©e : le titre est obligatoire.');
      return;
    }

    await withBusy($('createOffer'), async () => {
      try {
        const created = await internshipService.create(internship);
        logInto($('log'), 'Offre publiÃ©e', { id: created.id, title: created.title });
        $('title').value = '';
        $('description').value = '';
        await loadOffers();
      } catch (error) {
        reportError($('log'), 'Publication de lâ€™offre', error);
      }
    });
  }

  async function closeOffer(offer) {
    try {
      const updated = await internshipService.close(offer.id);
      logInto($('log'), 'Offre fermÃ©e', { id: updated.id, status: updated.status });
      await loadOffers();
    } catch (error) {
      reportError($('log'), 'Fermeture de lâ€™offre', error);
    }
  }

  async function deleteOffer(offer) {
    if (!window.confirm(`Supprimer Â« ${offer.title} Â» ?`)) return;
    try {
      await internshipService.remove(offer.id);
      logInto($('log'), 'Offre supprimÃ©e', { id: offer.id });
      if (state.selectedOffer && state.selectedOffer.id === offer.id) {
        state.selectedOffer = null;
        state.applications = [];
        renderApplications();
      }
      await loadOffers();
    } catch (error) {
      reportError($('log'), 'Suppression de lâ€™offre', error);
    }
  }

  // ------------------------------------------------------- applications
  async function loadApplications(offer, button) {
    state.selectedOffer = offer;
    await withBusy(button, async () => {
      try {
        const payload = await internshipService.applications(offer.id);
        state.applications = Application.listFromJson(payload);
        $('selectedOfferLabel').textContent = `${offer.title} Â· ${state.applications.length} candidature(s)`;
        renderApplications();
        document.getElementById('applicationsSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
        logInto($('log'), 'Candidatures chargÃ©es', { internshipId: offer.id, total: state.applications.length });
      } catch (error) {
        reportError($('log'), 'Chargement des candidatures', error);
      }
    });
  }

  function renderApplications() {
    const container = $('offerApplications');
    clear(container);

    if (!state.selectedOffer) {
      container.appendChild(emptyState('Choisissez Â« Candidatures Â» sur une offre.'));
      return;
    }
    if (!state.applications.length) {
      container.appendChild(emptyState('Aucune candidature pour cette offre.'));
      return;
    }

    state.applications.forEach((application) => {
      const card = el('div', 'card');

      const header = el('h3');
      header.appendChild(document.createTextNode(`Ã‰tudiant ${application.studentId} `));
      header.appendChild(badge(application.status));
      card.appendChild(header);

      if (application.fullName) card.appendChild(el('p', '', `Nom : ${application.fullName}`));
      card.appendChild(el('p', '', `${application.school || 'â€”'} Â· ${application.level || 'â€”'}${application.specialty ? ' Â· ' + application.specialty : ''}`));
      if (application.phone || application.email) {
        card.appendChild(el('p', '', `Contact : ${application.phone || 'â€”'}${application.email ? ' Â· ' + application.email : ''}`));
      }
      if (application.availability) {
        card.appendChild(el('p', '', `Disponible Ã  partir du ${formatDate(application.availability)}`));
      }
      if (application.coverLetter) card.appendChild(el('p', '', application.coverLetter));
      if (application.meetLink) {
        const meetP = el('p', '', `Meet : ${application.meetDate ? new Date(application.meetDate).toLocaleString('fr-FR') : 'date a confirmer'}`);
        card.appendChild(meetP);
        const openBtn = el('button', 'small', 'Ouvrir Meet');
        openBtn.addEventListener('click', () => { window.open(application.meetLink, '_blank', 'noopener,noreferrer'); });
        const meetActions = el('div', 'actions');
        meetActions.appendChild(openBtn);
        card.appendChild(meetActions);
      }
      card.appendChild(el('p', '', `ReÃ§ue le ${formatDate(application.createdAt)}`));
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
        actions.appendChild(statusButton(application, 'SHORTLISTED', 'Retenir', ''));
      }
      if (application.status === 'SHORTLISTED') {
        actions.appendChild(statusButton(application, 'ACCEPTED', 'Accepter', ''));
      }
      if (application.status === 'SUBMITTED' || application.status === 'SHORTLISTED') {
        actions.appendChild(statusButton(application, 'REJECTED', 'Refuser', 'danger'));
      }

      if (application.status === 'ACCEPTED') {
        const meetBtn = el('button', 'small secondary', application.meetLink ? 'Modifier lien Meet' : 'Ajouter lien Meet');
        meetBtn.addEventListener('click', () => setMeetLink(application));
        actions.appendChild(meetBtn);
      }

      // Contact student button
      const contactBtn = el('button', 'small secondary', 'Contacter');
      contactBtn.addEventListener('click', () => startThreadWith({
        recipientId: application.studentId,
        recipientRole: 'STUDENT',
        recipientName: application.fullName || application.studentId,
        internshipId: application.internshipId,
        internshipTitle: state.selectedOffer ? state.selectedOffer.title : ''
      }));
      actions.appendChild(contactBtn);

      if (actions.childNodes.length) card.appendChild(actions);
      container.appendChild(card);
    });
  }

  function statusButton(application, status, label, className) {
    const button = el('button', `small ${className}`.trim(), label);
    button.addEventListener('click', () => updateStatus(application, status));
    return button;
  }

  async function setMeetLink(application) {
    const link = window.prompt('Lien Meet (https://meet.google.com/...) :', application.meetLink || '');
    if (link === null) return;
    const dateInput = window.prompt('Date/heure (YYYY-MM-DD HH:MM, optionnel) :', application.meetDate ? new Date(application.meetDate).toISOString().slice(0,16).replace('T',' ') : '');
    if (dateInput === null) return;
    const meetDate = dateInput.trim() ? dateInput.trim().replace(' ','T') : null;
    try {
      const updated = await applicationService.setMeet(application.id, { meetLink: link.trim(), meetDate });
      logInto(log, 'Lien Meet enregistré', { id: updated.id });
      if (state.selectedOffer) {
        const payload = await internshipService.applications(state.selectedOffer.id);
        state.applications = Application.listFromJson(payload);
        renderApplications();
      }
    } catch (error) {
      reportError(log, 'Lien Meet', error);
    }
  }

  async function updateStatus(application, status) {
    try {
      const updated = await applicationService.updateStatus(application.id, status);
      logInto($('log'), `Candidature ${updated.status}`, { id: updated.id });
      if (status === 'ACCEPTED') {
        const offer = await internshipService.getById(application.internshipId);
        logInto($('log'), 'Acceptation : place dÃ©crÃ©mentÃ©e', {
          offre: offer.title,
          placesRestantes: offer.places,
          statutOffre: offer.status
        });
      }
      if (state.selectedOffer) {
        const payload = await internshipService.applications(state.selectedOffer.id);
        state.applications = Application.listFromJson(payload);
        renderApplications();
      }
      await loadOffers();
      await loadAgreements();
    } catch (error) {
      reportError($('log'), 'Mise Ã  jour de la candidature', error);
    }
  }

  // ---------------------------------------------------------- agreements
  async function loadAgreements() {
    try {
      state.agreements = await agreementService.list({ limit: 50 });
      renderAgreements();
      renderStats();
      logInto($('log'), `Conventions chargÃ©es : ${state.agreements.length}`);
    } catch (error) {
      reportError($('log'), 'Chargement des conventions', error);
    }
  }

  function renderAgreements() {
    const container = $('myAgreements');
    clear(container);

    if (!state.agreements.length) {
      container.appendChild(emptyState('Aucune convention. Elle est crÃ©Ã©e automatiquement lors dâ€™une acceptation.'));
      return;
    }

    state.agreements.forEach((agreement) => {
      const card = el('div', 'card');
      const header = el('h3');
      header.appendChild(document.createTextNode(`Convention Â· Ã©tudiant ${agreement.studentId} `));
      header.appendChild(badge(agreement.status));
      card.appendChild(header);

      card.appendChild(el('p', '', `SignÃ©e entreprise : ${agreement.isSignedByCompany ? 'oui' : 'non'}`));
      card.appendChild(el('p', '', `SignÃ©e Ã©tudiant : ${agreement.isSignedByStudent ? 'oui' : 'non'}`));
      card.appendChild(el('code', '', agreement.id));

      const actions = el('div', 'actions');

      if (agreement.canBeSent) {
        actions.appendChild(agreementButton(agreement, 'Envoyer', () => agreementService.send(agreement.id), ''));
      }
      if (agreement.status === 'SENT' || agreement.status === 'SIGNED_BY_STUDENT') {
        actions.appendChild(
          agreementButton(agreement, 'Signer (entreprise)', () => agreementService.sign(agreement.id, 'company'), '')
        );
      }
      if (agreement.canBeCancelled) {
        actions.appendChild(
          agreementButton(agreement, 'Annuler', () => agreementService.cancel(agreement.id), 'danger')
        );
      }

      if (actions.childNodes.length) card.appendChild(actions);
      container.appendChild(card);
    });
  }

  function agreementButton(agreement, label, action, className) {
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

  // ============================================================ MESSAGING
  async function loadThreads() {
    try {
      state.threads = await messageService.listThreads();
      renderThreads();
      logInto($('log'), `Messages : ${state.threads.length} conversation(s)`);
    } catch (error) {
      reportError($('log'), 'Chargement des messages', error);
    }
  }

  function renderThreads() {
    const container = $('threadList');
    clear(container);
    if (!state.threads.length) {
      container.appendChild(emptyState('Aucune conversation. Cliquez sur Â« Contacter Â» sur une candidature.'));
      return;
    }
    state.threads.forEach((thread) => {
      const other = (thread.participants || []).find((p) => p.userId !== currentUser.userId);
      const card = el('div', 'card');
      const header = el('h3');
      header.appendChild(document.createTextNode(other ? other.name : 'Conversation'));
      if (thread.unread) {
        header.appendChild(el('span', 'badge warn', `${thread.unread} non lu(s)`));
      }
      card.appendChild(header);
      if (thread.internshipTitle) card.appendChild(el('p', '', `Offre : ${thread.internshipTitle}`));
      if (thread.lastMessagePreview) card.appendChild(el('p', '', thread.lastMessagePreview));
      card.appendChild(el('p', 'hint', `Dernier message : ${formatDate(thread.lastMessageAt)}`));

      const actions = el('div', 'actions');
      const openBtn = el('button', 'small', 'Ouvrir');
      openBtn.addEventListener('click', () => openThread(thread));
      actions.appendChild(openBtn);
      card.appendChild(actions);

      container.appendChild(card);
    });
  }

  async function openThread(thread) {
    state.selectedThread = thread;
    const detail = $('threadDetail');
    detail.style.display = '';
    clear(detail);
    const other = (thread.participants || []).find((p) => p.userId !== currentUser.userId);
    detail.appendChild(el('h3', '', `Conversation avec ${other ? other.name : 'â€”'}`));
    if (thread.internshipTitle) detail.appendChild(el('p', '', `Offre : ${thread.internshipTitle}`));

    const messagesBox = el('div', 'messages-box');
    detail.appendChild(messagesBox);

    try {
      const payload = await messageService.getThread(thread._id || thread.id, { limit: 100 });
      const messages = Array.isArray(payload && payload.data) ? payload.data : [];
      messages.forEach((m) => {
        const row = el('div', 'message ' + (m.senderId === currentUser.userId ? 'mine' : 'theirs'));
        row.appendChild(el('div', 'message-meta', `${m.senderName || m.senderId} Â· ${formatDate(m.createdAt)}`));
        if (m.content) row.appendChild(el('p', 'message-text', m.content));
        if (m.attachmentUrl) {
          const link = el('a', 'small-link', m.attachmentName || 'PiÃ¨ce jointe (PDF)');
          link.href = m.attachmentUrl;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          row.appendChild(link);
        }
        messagesBox.appendChild(row);
      });
      messagesBox.scrollTop = messagesBox.scrollHeight;
    } catch (error) {
      reportError($('log'), 'Ouverture de la conversation', error);
    }

    $('messageComposer').style.display = '';
  }

  async function sendMessage() {
    if (!state.selectedThread) {
      logInto($('log'), 'SÃ©lectionnez une conversation.');
      return;
    }
    const content = $('messageInput').value.trim();
    const file = $('messageAttachment').files[0];
    let attachmentUrl = '';
    let attachmentName = '';
    if (file) {
      try {
        const uploaded = await uploadService.uploadPdf(file);
        attachmentUrl = uploaded.url;
        attachmentName = file.name;
      } catch (error) {
        reportError($('log'), 'Upload piÃ¨ce jointe', error);
        return;
      }
    }
    if (!content && !attachmentUrl) {
      logInto($('log'), 'Message vide.');
      return;
    }
    try {
      await messageService.sendMessage(state.selectedThread._id || state.selectedThread.id, {
        content,
        attachmentUrl,
        attachmentName
      });
      $('messageInput').value = '';
      $('messageAttachment').value = '';
      await openThread(state.selectedThread);
      await loadThreads();
    } catch (error) {
      reportError($('log'), 'Envoi du message', error);
    }
  }

  async function startThreadWith({ recipientId, recipientRole, recipientName, internshipId, internshipTitle }) {
    const first = window.prompt('Premier message Ã  envoyer :', '');
    if (first === null) return;
    const content = (first || '').trim();
    if (!content) {
      logInto($('log'), 'Message annulÃ© (vide).');
      return;
    }
    try {
      const result = await messageService.createThread({
        recipientId,
        recipientRole,
        recipientName,
        internshipId: internshipId || '',
        internshipTitle: internshipTitle || '',
        content
      });
      logInto($('log'), 'Conversation crÃ©Ã©e', { id: result.thread && (result.thread._id || result.thread.id) });
      state.selectedThread = result.thread;
      await loadThreads();
      await openThread(result.thread);
      document.getElementById('messagesSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
      reportError($('log'), 'CrÃ©ation de la conversation', error);
    }
  }

  // --------------------------------------------------------------- wiring
  $('offerForm').addEventListener('submit', createOffer);
  $('refreshOffers').addEventListener('click', loadOffers);
  $('refreshAgreements').addEventListener('click', loadAgreements);
  $('clearLog').addEventListener('click', () => {
    $('log').textContent = '';
  });

  // Messaging
  $('refreshThreads').addEventListener('click', loadThreads);
  $('sendMessageBtn').addEventListener('click', sendMessage);

  loadOffers();
  loadAgreements();
  loadThreads();
}




