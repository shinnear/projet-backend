import { $, clear, el, badge, formatDate, logInto, reportError, mountShell, statCard, emptyState, withBusy } from '../ui.js';
import { requireRole } from '../auth/session.js';
import { internshipService } from '../services/internshipService.js';
import { applicationService } from '../services/applicationService.js';
import { agreementService } from '../services/agreementService.js';
import { uploadService } from '../services/uploadService.js';
import { messageService } from '../services/messageService.js';
import { matchingService } from '../services/matchingService.js';
import { Application } from '../models/Application.js?v=2';
import { Internship } from '../models/Internship.js?v=3';

const APPLICANT_KEY = 'greenjob.applicant';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+0-9][0-9 ().-]{5,19}$/;
const MAX_FILE_SIZE = 5 * 1024 * 1024;

function isPdf(file) {
  return Boolean(file) && /\.pdf$/i.test(file.name) &&
    (!file.type || file.type === 'application/pdf' || file.type === 'application/x-pdf');
}

const session = requireRole('STUDENT');
if (session) init(session);

function init(currentUser) {
  mountShell(currentUser, {
    subtitle: 'Trouvez votre stage, postulez en ligne et suivez vos conventions.'
  });

  const state = {
    offers: [],
    applications: [],
    agreements: [],
    selectedAgreement: null,
    threads: [],
    selectedThread: null,
    matchResults: [],
    matchSkills: []
  };

  // ------------------------------------------------------------ candidature
  const dialog = $('applyDialog');
  const form = $('applyForm');
  const errorBox = $('applyError');

  function savedProfile() {
    try {
      return JSON.parse(localStorage.getItem(APPLICANT_KEY) || '{}') || {};
    } catch {
      return {};
    }
  }

  function rememberProfile(payload) {
    localStorage.setItem(
      APPLICANT_KEY,
      JSON.stringify({
        fullName: payload.fullName,
        email: payload.email,
        phone: payload.phone,
        school: payload.school,
        level: payload.level,
        specialty: payload.specialty
      })
    );
  }

  function letterMode() {
    const checked = form.querySelector('input[name="letterMode"]:checked');
    return checked ? checked.value : 'text';
  }

  function syncLetterPanel() {
    const isFile = letterMode() === 'file';
    $('letterTextPanel').classList.toggle('is-hidden', isFile);
    $('letterFilePanel').classList.toggle('is-hidden', !isFile);
  }

  function openApply(offer) {
    const profile = savedProfile();

    $('internshipId').value = offer.id;
    $('applyOfferTitle').textContent = `${offer.title} Â· ${offer.type} Â· ${offer.region || 'rÃ©gion ?'} Â· ${offer.places} place(s)`;
    $('fullName').value = profile.fullName || currentUser.name || '';
    $('email').value = profile.email || currentUser.email || '';
    $('phone').value = profile.phone || '';
    $('school').value = profile.school || 'ESPRIT';
    $('level').value = profile.level || 'PFE';
    $('specialty').value = profile.specialty || '';
    $('cvFile').value = '';
    $('letterFile').value = '';
    $('availability').value = '';
    $('cover').value = '';
    $('consent').checked = false;
    $('coverCount').textContent = '0';
    form.querySelector('input[name="letterMode"][value="text"]').checked = true;
    syncLetterPanel();
    hideError();

    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');

    $('phone').focus();
  }

  function closeApply() {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }

  function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.add('visible');
  }

  function hideError() {
    errorBox.textContent = '';
    errorBox.classList.remove('visible');
  }

  function validate() {
    const values = {
      fullName: $('fullName').value.trim(),
      email: $('email').value.trim(),
      phone: $('phone').value.trim(),
      school: $('school').value.trim(),
      level: $('level').value.trim(),
      specialty: $('specialty').value.trim(),
      availability: $('availability').value,
      coverLetter: $('cover').value.trim()
    };

    const cvFile = $('cvFile').files[0];
    const letterFile = $('letterFile').files[0];
    const mode = letterMode();

    if (values.fullName.length < 2) return { error: 'Indiquez votre nom complet.', field: 'fullName' };
    if (!EMAIL_RE.test(values.email)) return { error: 'Email invalide : exemple etudiant@ecole.tn', field: 'email' };
    if (!PHONE_RE.test(values.phone)) return { error: 'TÃ©lÃ©phone invalide : 8 Ã  15 chiffres, +216 acceptÃ©.', field: 'phone' };
    if (values.school.length < 2) return { error: 'Indiquez votre Ã©cole ou universitÃ©.', field: 'school' };
    if (!values.level) return { error: 'Choisissez votre niveau.', field: 'level' };
    if (values.specialty.length < 2) return { error: 'Indiquez votre spÃ©cialitÃ© (ex. GÃ©nie logiciel).', field: 'specialty' };

    if (!cvFile) return { error: 'SÃ©lectionnez votre CV au format PDF.', field: 'cvFile' };
    if (!isPdf(cvFile)) return { error: 'Le CV doit Ãªtre un fichier PDF.', field: 'cvFile' };
    if (cvFile.size > MAX_FILE_SIZE) return { error: 'Le CV ne doit pas dÃ©passer 5 Mo.', field: 'cvFile' };

    if (mode === 'text' && values.coverLetter.length < 30) {
      return { error: 'La lettre de motivation doit contenir au moins 30 caractÃ¨res.', field: 'cover' };
    }
    if (mode === 'file' && !letterFile) {
      return { error: 'SÃ©lectionnez votre lettre de motivation au format PDF.', field: 'letterFile' };
    }
    if (mode === 'file' && !isPdf(letterFile)) {
      return { error: 'La lettre de motivation doit Ãªtre un fichier PDF.', field: 'letterFile' };
    }
    if (mode === 'file' && letterFile.size > MAX_FILE_SIZE) {
      return { error: 'La lettre ne doit pas dÃ©passer 5 Mo.', field: 'letterFile' };
    }
    if (!$('consent').checked) {
      return { error: 'Merci de cocher la case dâ€™autorisation avant dâ€™envoyer.', field: 'consent' };
    }
    return { values, cvFile, letterFile: mode === 'file' ? letterFile : null };
  }

  async function submitApplication(event) {
    event.preventDefault();
    hideError();

    const result = validate();
    if (result.error) {
      showError(result.error);
      $(result.field).focus();
      return;
    }
    const { values, cvFile, letterFile } = result;

    const internshipId = $('internshipId').value;

    await withBusy($('submitApply'), async () => {
      try {
        const [cv, letter] = await Promise.all([
          uploadService.uploadPdf(cvFile),
          letterFile ? uploadService.uploadPdf(letterFile) : Promise.resolve(null)
        ]);
        values.cvUrl = cv.url;
        values.coverLetterUrl = letter ? letter.url : '';
        values.coverLetter = letter ? '' : values.coverLetter;

        const application = new Application(values);
        const created = await applicationService.apply(internshipId, application);
        rememberProfile(values);
        closeApply();
        logInto($('log'), 'Candidature envoyÃ©e', {
          offre: $('applyOfferTitle').textContent,
          id: created.id,
          statut: created.status
        });
        toast('Candidature envoyÃ©e Ã  lâ€™entreprise.');
        await Promise.all([loadMyApplications(), loadOffers()]);
        document.getElementById('applicationsSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (error) {
        if (error.code === 'DUPLICATE_APPLICATION') {
          showError('Vous avez dÃ©jÃ  postulÃ© Ã  cette offre.');
        } else if (error.code === 'OFFER_CLOSED' || error.code === 'OFFER_EXPIRED') {
          showError('Cette offre nâ€™accepte plus de candidatures.');
        } else if (error.code === 'INVALID_FILE_TYPE' || error.code === 'FILE_TOO_LARGE' || error.code === 'NO_FILE') {
          showError(error.message);
        } else if (error.code === 'VALIDATION_ERROR') {
          showError(error.message + (error.details && error.details.length ? ' â€” ' + error.details[0].msg : ''));
        } else {
          showError(error.message || 'Envoi impossible.');
        }
        reportError($('log'), 'Envoi de la candidature', error);
      }
    });
  }

  function toast(message) {
    const node = el('div', 'toast', message);
    document.body.appendChild(node);
    setTimeout(() => node.remove(), 3200);
  }

  // ---------------------------------------------------------------- offers
  function applicationStatusByOffer() {
    const map = new Map();
    state.applications.forEach((application) => {
      if (application.internshipId) map.set(application.internshipId, application.status);
    });
    return map;
  }

  async function loadOffers() {
    try {
      state.offers = await internshipService.list({
        status: $('filterStatus').value,
        metier: $('filterMetier').value.trim(),
        region: $('filterRegion').value.trim(),
        search: $('filterSearch').value.trim(),
        limit: 50
      });
      renderOffers();
      renderStats();
      logInto($('log'), `Offres chargÃ©es : ${state.offers.length}`);
    } catch (error) {
      reportError($('log'), 'Chargement des offres', error);
    }
  }

  function renderOffers() {
    const container = $('offers');
    clear(container);
    $('offerCount').textContent = `${state.offers.length} offre(s)`;
    const applied = applicationStatusByOffer();

    if (!state.offers.length) {
      container.appendChild(emptyState('Aucune offre pour ces critÃ¨res.'));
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
      const existing = applied.get(offer.id);
      const label =
        existing === 'WITHDRAWN'
          ? 'Candidature retirÃ©e'
          : existing === 'REJECTED'
          ? 'Candidature refusÃ©e'
          : existing
          ? 'DÃ©jÃ  postulÃ©'
          : 'Postuler';

      const applyBtn = el('button', 'small', label);
      applyBtn.disabled = Boolean(existing) || offer.status !== 'OPEN';
      applyBtn.addEventListener('click', () => openApply(offer));
      actions.appendChild(applyBtn);

      // Contact employer button
      const contactBtn = el('button', 'small secondary', 'Contacter');
      contactBtn.addEventListener('click', () => startThreadWith({
        recipientId: offer.employerId,
        recipientRole: 'EMPLOYER',
        recipientName: 'Employeur',
        internshipId: offer.id,
        internshipTitle: offer.title
      }));
      actions.appendChild(contactBtn);

      card.appendChild(actions);
      container.appendChild(card);
    });
  }

  // ------------------------------------------------------- applications
  async function loadMyApplications() {
    try {
      state.applications = await applicationService.mine({ limit: 50 });
      renderApplications();
      renderOffers();
      renderStats();
      logInto($('log'), `Mes candidatures : ${state.applications.length}`);
    } catch (error) {
      reportError($('log'), 'Chargement des candidatures', error);
    }
  }

  function renderApplications() {
    const container = $('myApplications');
    clear(container);

    if (!state.applications.length) {
      container.appendChild(emptyState('Aucune candidature pour le moment. Cliquez sur Â« Postuler Â» sur une offre.'));
      return;
    }

    state.applications.forEach((application) => {
      const offer = state.offers.find((candidate) => candidate.id === application.internshipId);
      const card = el('div', 'card');

      const header = el('h3');
      header.appendChild(document.createTextNode(offer ? offer.title : 'Candidature'));
      header.appendChild(badge(application.status));
      card.appendChild(header);

      if (!offer) card.appendChild(el('p', '', `Offre : ${application.internshipId}`));
      if (application.fullName) card.appendChild(el('p', '', `Candidat : ${application.fullName}`));
      card.appendChild(el('p', '', `${application.school || 'â€”'} Â· ${application.level || 'â€”'}${application.specialty ? ' Â· ' + application.specialty : ''}`));
      if (application.phone) card.appendChild(el('p', '', `Contact : ${application.phone}${application.email ? ' Â· ' + application.email : ''}`));
      if (application.availability) card.appendChild(el('p', '', `Disponible Ã  partir du ${formatDate(application.availability)}`));
      if (application.coverLetter) card.appendChild(el('p', '', application.coverLetter));
      if (application.meetLink) {
        card.appendChild(el('p', '', `Meet : ${application.meetDate ? new Date(application.meetDate).toLocaleString('fr-FR') : 'date a confirmer'}`));
        const openBtn = el('button', 'small', 'Ouvrir Meet');
        openBtn.addEventListener('click', () => { window.open(application.meetLink, '_blank', 'noopener,noreferrer'); });
        const meetActions = el('div', 'actions');
        meetActions.appendChild(openBtn);
        card.appendChild(meetActions);
      }
      card.appendChild(el('p', '', `EnvoyÃ©e le ${formatDate(application.createdAt)}`));
      card.appendChild(el('code', '', application.id));

      const actions = el('div', 'actions');

      if (application.cvUrl) {
        const cvLink = el('a', 'small-link', 'Voir mon CV');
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

      const agreementBtn = el('button', 'small secondary', 'Convention');
      agreementBtn.addEventListener('click', () => loadAgreementForApplication(application));
      actions.appendChild(agreementBtn);

      if (application.canWithdraw) {
        const withdrawBtn = el('button', 'small danger', 'Retirer');
        withdrawBtn.addEventListener('click', () => withdrawApplication(application));
        actions.appendChild(withdrawBtn);
      }

      // Contact employer button (if we know the employer)
      if (offer && offer.employerId) {
        const contactBtn = el('button', 'small secondary', 'Contacter entreprise');
        contactBtn.addEventListener('click', () => startThreadWith({
          recipientId: offer.employerId,
          recipientRole: 'EMPLOYER',
          recipientName: 'Employeur',
          internshipId: offer.id,
          internshipTitle: offer.title
        }));
        actions.appendChild(contactBtn);
      }

      card.appendChild(actions);
      container.appendChild(card);
    });
  }

  async function withdrawApplication(application) {
    if (!window.confirm('Retirer cette candidature ?')) return;
    try {
      const updated = await applicationService.withdraw(application.id);
      logInto($('log'), 'Candidature retirÃ©e', { id: updated.id, status: updated.status });
      await Promise.all([loadMyApplications(), loadOffers()]);
    } catch (error) {
      reportError($('log'), 'Retrait de la candidature', error);
    }
  }

  // ---------------------------------------------------------- agreements
  async function loadAgreements() {
    try {
      state.agreements = await agreementService.list({ limit: 50 });
      renderAgreements();
      renderStats();
      logInto($('log'), `Mes conventions : ${state.agreements.length}`);
    } catch (error) {
      reportError($('log'), 'Chargement des conventions', error);
    }
  }

  async function loadAgreementForApplication(application) {
    try {
      const agreement = await agreementService.byApplication(application.id);
      showAgreement(agreement);
      logInto($('log'), 'Convention trouvÃ©e', { applicationId: application.id, status: agreement.status });
      $('agreementsSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
      reportError($('log'), 'Convention de la candidature', error);
    }
  }

  function showAgreement(agreement) {
    state.selectedAgreement = agreement;
    const container = $('agreementDetail');
    clear(container);

    const card = el('div', 'card highlight');
    const header = el('h3');
    header.appendChild(document.createTextNode('Ma convention '));
    header.appendChild(badge(agreement.status));
    card.appendChild(header);

    card.appendChild(el('p', '', `Entreprise : ${agreement.companyId}`));
    card.appendChild(el('p', '', `SignÃ©e entreprise : ${agreement.isSignedByCompany ? 'oui' : 'non'}`));
    card.appendChild(el('p', '', `SignÃ©e Ã©tudiant : ${agreement.isSignedByStudent ? 'oui' : 'non'}`));
    card.appendChild(el('code', '', agreement.id));

    const actions = el('div', 'actions');

    if (agreement.status === 'SENT' || agreement.status === 'SIGNED_BY_COMPANY') {
      const signBtn = el('button', 'small', 'Signer (Ã©tudiant)');
      signBtn.addEventListener('click', () => runAgreementAction('Signature Ã©tudiant', () => agreementService.sign(agreement.id)));
      actions.appendChild(signBtn);
    }
    if (agreement.canBeCancelled) {
      const cancelBtn = el('button', 'small danger', 'Annuler');
      cancelBtn.addEventListener('click', () => runAgreementAction('Annulation', () => agreementService.cancel(agreement.id)));
      actions.appendChild(cancelBtn);
    }

    if (actions.childNodes.length) card.appendChild(actions);
    container.appendChild(card);
  }

  function renderAgreements() {
    const container = $('myAgreements');
    clear(container);

    if (!state.agreements.length) {
      container.appendChild(emptyState('Aucune convention. Elle apparaÃ®t aprÃ¨s acceptation dâ€™une candidature.'));
      return;
    }

    state.agreements.forEach((agreement) => {
      const card = el('div', 'card');
      const header = el('h3');
      header.appendChild(document.createTextNode('Convention '));
      header.appendChild(badge(agreement.status));
      card.appendChild(header);

      card.appendChild(el('p', '', `Entreprise : ${agreement.companyId}`));
      card.appendChild(el('p', '', `SignÃ©e entreprise : ${agreement.isSignedByCompany ? 'oui' : 'non'}`));
      card.appendChild(el('p', '', `SignÃ©e Ã©tudiant : ${agreement.isSignedByStudent ? 'oui' : 'non'}`));
      card.appendChild(el('code', '', agreement.id));

      const actions = el('div', 'actions');
      const detailBtn = el('button', 'small secondary', 'DÃ©tails');
      detailBtn.addEventListener('click', () => showAgreement(agreement));
      actions.appendChild(detailBtn);
      card.appendChild(actions);

      container.appendChild(card);
    });
  }

  async function runAgreementAction(label, action) {
    try {
      const updated = await action();
      showAgreement(updated);
      logInto($('log'), `${label} OK`, { id: updated.id, status: updated.status });
      await loadAgreements();
    } catch (error) {
      reportError($('log'), label, error);
    }
  }

  // -------------------------------------------------------------- stats
  function renderStats() {
    const container = $('stats');
    clear(container);
    container.appendChild(statCard('Offres ouvertes', state.offers.filter((offer) => offer.isOpen).length));
    container.appendChild(statCard('Candidatures', state.applications.length));
    container.appendChild(
      statCard('AcceptÃ©es', state.applications.filter((application) => application.status === 'ACCEPTED').length)
    );
    container.appendChild(statCard('Conventions', state.agreements.length));
  }

  // ============================================================ MATCHING
  async function runMatching() {
    const file = $('matchCvFile').files[0];
    if (!file) {
      logInto($('log'), 'Matching : sÃ©lectionnez un CV PDF.');
      return;
    }
    if (!isPdf(file)) {
      logInto($('log'), 'Matching : le fichier doit Ãªtre un PDF.');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      logInto($('log'), 'Matching : fichier trop volumineux (5 Mo max).');
      return;
    }
    await withBusy($('runMatching'), async () => {
      try {
        const result = await matchingService.matchCv(file);
        state.matchSkills = result.cvSkills || [];
        state.matchResults = result.matches || [];
        renderMatchResults();
        const skillsNode = $('matchSkills');
        skillsNode.textContent = state.matchSkills.length
          ? `CompÃ©tences dÃ©tectÃ©es : ${state.matchSkills.join(', ')}`
          : 'Aucune compÃ©tence dÃ©tectÃ©e dans le CV.';
        logInto($('log'), 'Matching terminÃ©', {
          competences: state.matchSkills.length,
          offres: state.matchResults.length,
          meilleurScore: state.matchResults.length ? state.matchResults[0].score : 0
        });
      } catch (error) {
        reportError($('log'), 'Matching intelligent', error);
      }
    });
  }

  function renderMatchResults() {
    const container = $('matchResults');
    clear(container);
    if (!state.matchResults.length) {
      container.appendChild(emptyState('Aucun rÃ©sultat. Importez un CV pour lancer le matching.'));
      return;
    }
    state.matchResults.forEach((entry) => {
      const offer = Internship.fromJson(entry.internship);
      const card = el('div', 'card');
      const header = el('h3');
      header.appendChild(document.createTextNode(offer.title || '(sans titre) '));
      const scoreBadge = el('span', 'badge', `${entry.score}% match`);
      header.appendChild(scoreBadge);
      card.appendChild(header);

      card.appendChild(el('p', '', `${offer.metier ? `MÃ©tier : ${offer.metier} Â· ` : ''}${offer.type} Â· ${offer.region || 'rÃ©gion ?'} Â· ${offer.places} place(s)`));
      if (entry.matchedSkills && entry.matchedSkills.length) {
        card.appendChild(el('p', '', `CompÃ©tences communes : ${entry.matchedSkills.join(', ')}`));
      }
      if (entry.reasons && entry.reasons.length) {
        const ul = el('ul', 'match-reasons');
        entry.reasons.forEach((r) => {
          const li = el('li', '', r);
          ul.appendChild(li);
        });
        card.appendChild(ul);
      }
      if (entry.missingSkills && entry.missingSkills.length) {
        card.appendChild(el('p', 'hint', `Ã€ renforcer : ${entry.missingSkills.join(', ')}`));
      }

      const actions = el('div', 'actions');
      const applied = applicationStatusByOffer().get(offer.id);
      const label =
        applied === 'WITHDRAWN'
          ? 'Candidature retirée'
          : applied === 'REJECTED'
          ? 'Candidature refusée'
          : applied
          ? 'Déjà postulé'
          : 'Postuler';
      const applyBtn = el('button', 'small', label);
      applyBtn.disabled = Boolean(applied) || offer.status !== 'OPEN';
      applyBtn.addEventListener('click', () => openApply(offer));
      actions.appendChild(applyBtn);
      card.appendChild(actions);

      container.appendChild(card);
    });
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
      container.appendChild(emptyState('Aucune conversation. Cliquez sur Â« Contacter Â» sur une offre ou une candidature.'));
      return;
    }
    state.threads.forEach((thread) => {
      const other = (thread.participants || []).find((p) => p.userId !== currentUser.userId);
      const card = el('div', 'card');
      const header = el('h3');
      header.appendChild(document.createTextNode(other ? other.name : 'Conversation'));
      if (thread.unread) {
        const badgeNode = el('span', 'badge warn', `${thread.unread} non lu(s)`);
        header.appendChild(badgeNode);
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
        const meta = el('div', 'message-meta', `${m.senderName || m.senderId} Â· ${formatDate(m.createdAt)}`);
        row.appendChild(meta);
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
      if (!isPdf(file)) {
        logInto($('log'), 'PiÃ¨ce jointe : PDF uniquement.');
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        logInto($('log'), 'PiÃ¨ce jointe : 5 Mo max.');
        return;
      }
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

  // -------------------------------------------------------------- wiring
  form.addEventListener('submit', submitApplication);
  form.addEventListener('input', hideError);
  form.addEventListener('change', hideError);
  form.querySelectorAll('input[name="letterMode"]').forEach((radio) => {
    radio.addEventListener('change', syncLetterPanel);
  });
  $('closeApply').addEventListener('click', closeApply);
  $('cancelApply').addEventListener('click', closeApply);
  $('cover').addEventListener('input', () => {
    $('coverCount').textContent = String($('cover').value.trim().length);
  });

  $('loadOffers').addEventListener('click', loadOffers);
  $('filterSearch').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') loadOffers();
  });
  $('filterMetier').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') loadOffers();
  });
  $('loadMyApplications').addEventListener('click', loadMyApplications);
  $('refreshAgreements').addEventListener('click', loadAgreements);
  $('clearLog').addEventListener('click', () => {
    $('log').textContent = '';
  });

  // Matching
  $('runMatching').addEventListener('click', runMatching);

  // Messaging
  $('refreshThreads').addEventListener('click', loadThreads);
  $('sendMessageBtn').addEventListener('click', sendMessage);

  loadOffers();
  loadMyApplications();
  loadAgreements();
  loadThreads();
}

// applicationService helper (kept at module scope for compatibility)
// (applicationService is imported above)






