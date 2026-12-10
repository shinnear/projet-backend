/**
 * GreenJob — Full Database Seeder
 * Run with: node seed/seed.js
 *
 * Seeds all 5 databases through the API Gateway (port 3000).
 * Make sure all containers are running before executing.
 */

const axios = require('axios');

const BASE = 'http://localhost:3000/api';
const log  = (msg) => console.log(`\x1b[36m[seed]\x1b[0m ${msg}`);
const ok   = (msg) => console.log(`\x1b[32m[✓]\x1b[0m ${msg}`);
const warn = (msg) => console.log(`\x1b[33m[!]\x1b[0m ${msg}`);
const err  = (msg) => console.log(`\x1b[31m[✗]\x1b[0m ${msg}`);

// ── Helpers ─────────────────────────────────────────────────────────

const api = axios.create({ baseURL: BASE });

const withToken = (token) => ({ headers: { Authorization: `Bearer ${token}` } });

const register = async (user) => {
  try {
    const res = await api.post('/auth/register', user);
    ok(`Registered: ${user.email} (${user.role})`);
    return { token: res.data.token, user: res.data.user };
  } catch (e) {
    if (e.response?.status === 409) {
      warn(`Already exists: ${user.email} — logging in`);
      const res = await api.post('/auth/login', { email: user.email, password: user.password });
      return { token: res.data.token, user: res.data.user };
    }
    err(`Register failed for ${user.email}: ${e.response?.data?.message}`);
    throw e;
  }
};

const post = async (path, data, token) => {
  try {
    const res = await api.post(path, data, withToken(token));
    return res.data;
  } catch (e) {
    if (e.response?.status === 409) {
      warn(`Already exists: ${path}`);
      return null;
    }
    err(`POST ${path} failed: ${e.response?.data?.message || e.message}`);
    return null;
  }
};

const get = async (path, token, params = {}) => {
  try {
    const res = await api.get(path, { ...withToken(token), params });
    return res.data;
  } catch (e) {
    err(`GET ${path} failed: ${e.response?.data?.message || e.message}`);
    return null;
  }
};

// ── Main ─────────────────────────────────────────────────────────────

async function seed() {
  console.log('\n\x1b[1m🌱 GreenJob Database Seeder\x1b[0m\n');

  // ── 1. Users ─────────────────────────────────────────────────────
  log('Creating users...');

  const { token: t1, user: candidat1 } = await register({
    nom: 'Dupont', prenom: 'Alice', email: 'alice@greenjob.com', password: 'password123',
    role: 'candidat',
    competences: ['JavaScript', 'Node.js', 'React', 'MongoDB', 'Docker'],
  });

  const { token: t2, user: candidat2 } = await register({
    nom: 'Benali', prenom: 'Youssef', email: 'youssef@greenjob.com', password: 'password123',
    role: 'candidat',
    competences: ['Python', 'Django', 'PostgreSQL', 'Docker', 'Machine Learning'],
  });

  const { token: t3, user: candidat3 } = await register({
    nom: 'Martin', prenom: 'Sophie', email: 'sophie@greenjob.com', password: 'password123',
    role: 'candidat',
    competences: ['React', 'TypeScript', 'CSS', 'Figma', 'Node.js'],
  });

  const { token: t4, user: recruteur1 } = await register({
    nom: 'Leclerc', prenom: 'Pierre', email: 'pierre@techcorp.com', password: 'password123',
    role: 'recruteur',
  });

  const { token: t5, user: recruteur2 } = await register({
    nom: 'Moreau', prenom: 'Claire', email: 'claire@startup.io', password: 'password123',
    role: 'recruteur',
  });

  const { token: t6, user: formateur1 } = await register({
    nom: 'Bernard', prenom: 'Marc', email: 'marc@formation.fr', password: 'password123',
    role: 'formateur',
    competences: ['JavaScript', 'Node.js', 'React', 'MongoDB'],
  });

  const { token: t7, user: formateur2 } = await register({
    nom: 'Rousseau', prenom: 'Emma', email: 'emma@formation.fr', password: 'password123',
    role: 'formateur',
    competences: ['Python', 'Machine Learning', 'Data Science', 'TensorFlow'],
  });

  ok(`Created ${7} users\n`);

  // ── 2. Avis ───────────────────────────────────────────────────────
  log('Creating avis...');

  await post('/avis', { cibleId: candidat1.id, note: 5, commentaire: 'Excellent profil technique, très motivée et sérieuse.' }, t4);
  await post('/avis', { cibleId: candidat2.id, note: 4, commentaire: 'Bon développeur Python, maîtrise bien Django.' }, t5);
  await post('/avis', { cibleId: candidat3.id, note: 5, commentaire: 'Très bonne maîtrise du frontend, créative et rigoureuse.' }, t4);
  ok('Created avis\n');

  // ── 3. Offres ─────────────────────────────────────────────────────
  log('Creating offres emploi...');

  const offre1 = await post('/offres', {
    titre: 'Développeur Node.js Senior',
    description: 'Nous recherchons un développeur Node.js expérimenté pour rejoindre notre équipe backend.\n\nVous serez responsable de la conception et du développement d\'APIs REST haute performance, de l\'intégration avec des bases de données MongoDB et Redis, et de la mise en place de pipelines CI/CD.\n\nEnvironnement de travail moderne, équipe passionnée, projets challengeants.',
    domaine: 'Développement Web',
    competencesRequises: ['Node.js', 'MongoDB', 'JavaScript', 'Docker'],
    typeContrat: 'CDI',
    localisation: 'Paris, France',
    salaire: 55000,
    dateLimite: '2027-06-30',
  }, t4);

  const offre2 = await post('/offres', {
    titre: 'Développeur React Full Stack',
    description: 'Startup en forte croissance recherche un développeur Full Stack React/Node.js.\n\nMission principale : développer et maintenir notre plateforme SaaS B2B. Vous travaillerez en méthode agile avec des sprints de 2 semaines.\n\nTélétravail possible 3 jours/semaine.',
    domaine: 'Développement Web',
    competencesRequises: ['React', 'Node.js', 'TypeScript', 'MongoDB'],
    typeContrat: 'CDI',
    localisation: 'Lyon ou Remote',
    salaire: 48000,
    dateLimite: '2027-07-15',
  }, t5);

  const offre3 = await post('/offres', {
    titre: 'Data Scientist / ML Engineer',
    description: 'Rejoignez notre équipe Data pour développer des modèles de Machine Learning appliqués à l\'analyse prédictive.\n\nVous travaillerez sur des datasets volumieux et déploierez des modèles en production via notre infrastructure cloud.\n\nExpérience en NLP appréciée.',
    domaine: 'Data Science',
    competencesRequises: ['Python', 'Machine Learning', 'TensorFlow', 'PostgreSQL'],
    typeContrat: 'CDI',
    localisation: 'Paris, France',
    salaire: 60000,
    dateLimite: '2027-08-01',
  }, t4);

  const offre4 = await post('/offres', {
    titre: 'Développeur Frontend React',
    description: 'Nous cherchons un développeur Frontend passionné par l\'UX/UI pour travailler sur notre application web grand public.\n\nVous collaborerez étroitement avec les designers et le backend pour livrer des interfaces réactives et accessibles.',
    domaine: 'Développement Web',
    competencesRequises: ['React', 'TypeScript', 'CSS', 'Figma'],
    typeContrat: 'CDD',
    localisation: 'Bordeaux, France',
    salaire: 42000,
    dateLimite: '2027-05-30',
  }, t5);

  const offre5 = await post('/offres', {
    titre: 'Ingénieur DevOps',
    description: 'Nous recherchons un ingénieur DevOps pour gérer notre infrastructure cloud et nos pipelines de déploiement.\n\nMission : automatiser les déploiements, monitorer la production, optimiser les coûts cloud AWS.',
    domaine: 'DevOps',
    competencesRequises: ['Docker', 'Kubernetes', 'AWS', 'CI/CD'],
    typeContrat: 'CDI',
    localisation: 'Paris ou Remote',
    salaire: 58000,
    dateLimite: '2027-07-01',
  }, t4);

  const offre6 = await post('/offres', {
    titre: 'Développeur Python / Django',
    description: 'Stage de fin d\'études pour développeur Python dans une scale-up fintech.\n\nVous contribuerez au développement de nouvelles fonctionnalités de notre API de paiement et participerez aux code reviews.',
    domaine: 'Développement Web',
    competencesRequises: ['Python', 'Django', 'PostgreSQL'],
    typeContrat: 'stage',
    localisation: 'Paris, France',
    salaire: 1200,
    dateLimite: '2027-04-30',
  }, t5);

  const offreId1 = offre1?.offre?._id;
  const offreId2 = offre2?.offre?._id;
  const offreId3 = offre3?.offre?._id;

  ok(`Created ${6} offres\n`);

  // ── 4. Formations ─────────────────────────────────────────────────
  log('Creating formations...');

  const form1 = await post('/formations', {
    titre: 'Node.js & Express — Du débutant à l\'expert',
    description: 'Maîtrisez Node.js et Express pour construire des APIs REST robustes et performantes. Cette formation couvre les fondamentaux jusqu\'aux patterns avancés utilisés en production.',
    categorie: 'Développement Backend',
    niveau: 'intermédiaire',
    duree: '20h',
    contenu: [
      'Introduction à Node.js et l\'event loop',
      'Express.js — routing et middlewares',
      'MongoDB avec Mongoose',
      'Authentification JWT',
      'Tests avec Jest',
      'Déploiement avec Docker',
    ],
  }, t6);

  const form2 = await post('/formations', {
    titre: 'React 18 — Développement moderne',
    description: 'Apprenez React 18 avec les hooks, le context API, React Query et les meilleures pratiques de l\'écosystème React.',
    categorie: 'Développement Frontend',
    niveau: 'intermédiaire',
    duree: '25h',
    contenu: [
      'Fondamentaux React et JSX',
      'Hooks : useState, useEffect, useContext',
      'React Query — data fetching',
      'React Router v6',
      'Material UI',
      'Optimisation des performances',
    ],
  }, t6);

  const form3 = await post('/formations', {
    titre: 'Machine Learning avec Python',
    description: 'Introduction au Machine Learning en Python. De la préparation des données jusqu\'au déploiement de modèles en production.',
    categorie: 'Data Science',
    niveau: 'débutant',
    duree: '30h',
    contenu: [
      'Introduction au Machine Learning',
      'NumPy et Pandas',
      'Scikit-learn — algorithmes classiques',
      'Réseaux de neurones avec TensorFlow',
      'Évaluation et validation des modèles',
      'Déploiement avec Flask',
    ],
  }, t7);

  const form4 = await post('/formations', {
    titre: 'Docker & Kubernetes pour développeurs',
    description: 'Conteneurisez vos applications et orchestrez-les avec Kubernetes. Formation pratique avec des exercices sur de vrais projets.',
    categorie: 'DevOps',
    niveau: 'avancé',
    duree: '15h',
    contenu: [
      'Docker fondamentaux',
      'Dockerfile et multi-stage builds',
      'Docker Compose',
      'Introduction à Kubernetes',
      'Déploiements et services K8s',
      'Helm charts',
    ],
  }, t6);

  const formId1 = form1?.formation?._id;
  const formId2 = form2?.formation?._id;
  const formId3 = form3?.formation?._id;

  ok(`Created ${4} formations\n`);

  // ── 5. Quizz ──────────────────────────────────────────────────────
  log('Creating quizz...');

  if (formId1) {
    await post('/quizz', {
      formationId: formId1,
      titre: 'Évaluation Node.js — Niveau 1',
      dureeMax: 15,
      questions: [
        {
          enonce: 'Quel est le gestionnaire de paquets officiel de Node.js ?',
          choix: ['pip', 'npm', 'composer', 'gradle'],
          bonneReponse: 'npm',
          points: 2,
        },
        {
          enonce: 'Quelle méthode Express permet de définir une route GET ?',
          choix: ['app.get()', 'app.route()', 'app.fetch()', 'app.request()'],
          bonneReponse: 'app.get()',
          points: 2,
        },
        {
          enonce: 'Quel est le port par défaut de MongoDB ?',
          choix: ['5432', '3306', '27017', '6379'],
          bonneReponse: '27017',
          points: 1,
        },
        {
          enonce: 'Comment rendre le champ "password" non retourné par défaut dans Mongoose ?',
          choix: ['hidden: true', 'select: false', 'private: true', 'exclude: true'],
          bonneReponse: 'select: false',
          points: 3,
        },
        {
          enonce: 'Quelle commande installe les dépendances sans devDependencies ?',
          choix: ['npm install', 'npm install --production', 'npm install --omit=dev', 'npm ci'],
          bonneReponse: 'npm install --omit=dev',
          points: 2,
        },
      ],
    }, t6);
    ok('Created quizz for Node.js formation');
  }

  if (formId2) {
    await post('/quizz', {
      formationId: formId2,
      titre: 'Évaluation React — Hooks',
      dureeMax: 10,
      questions: [
        {
          enonce: 'Quel hook React est utilisé pour gérer l\'état local d\'un composant ?',
          choix: ['useEffect', 'useState', 'useContext', 'useReducer'],
          bonneReponse: 'useState',
          points: 2,
        },
        {
          enonce: 'Quel hook déclenche des effets de bord après le rendu ?',
          choix: ['useState', 'useMemo', 'useEffect', 'useRef'],
          bonneReponse: 'useEffect',
          points: 2,
        },
        {
          enonce: 'Comment éviter de recalculer une valeur coûteuse à chaque rendu ?',
          choix: ['useEffect', 'useCallback', 'useMemo', 'useRef'],
          bonneReponse: 'useMemo',
          points: 3,
        },
      ],
    }, t6);
    ok('Created quizz for React formation');
  }

  if (formId3) {
    await post('/quizz', {
      formationId: formId3,
      titre: 'Évaluation ML — Fondamentaux',
      dureeMax: 20,
      questions: [
        {
          enonce: 'Quelle bibliothèque Python est utilisée pour le Machine Learning classique ?',
          choix: ['TensorFlow', 'PyTorch', 'Scikit-learn', 'Keras'],
          bonneReponse: 'Scikit-learn',
          points: 2,
        },
        {
          enonce: 'Qu\'est-ce que l\'overfitting ?',
          choix: [
            'Le modèle est trop simple',
            'Le modèle mémorise les données d\'entraînement et généralise mal',
            'Le modèle s\'entraîne trop lentement',
            'Le dataset est trop grand',
          ],
          bonneReponse: 'Le modèle mémorise les données d\'entraînement et généralise mal',
          points: 3,
        },
        {
          enonce: 'Quelle métrique est utilisée pour évaluer un modèle de classification binaire ?',
          choix: ['RMSE', 'MAE', 'F1-Score', 'R²'],
          bonneReponse: 'F1-Score',
          points: 2,
        },
      ],
    }, t7);
    ok('Created quizz for ML formation\n');
  }

  // ── 6. Inscriptions aux formations ────────────────────────────────
  log('Enrolling users in formations...');

  if (formId1) {
    await post(`/formations/${formId1}/inscrire`, {}, t1);
    await post(`/formations/${formId1}/inscrire`, {}, t2);
    ok('Alice & Youssef enrolled in Node.js formation');
  }
  if (formId2) {
    await post(`/formations/${formId2}/inscrire`, {}, t1);
    await post(`/formations/${formId2}/inscrire`, {}, t3);
    ok('Alice & Sophie enrolled in React formation');
  }
  if (formId3) {
    await post(`/formations/${formId3}/inscrire`, {}, t2);
    ok('Youssef enrolled in ML formation\n');
  }

  // ── 7. MicroProjets ───────────────────────────────────────────────
  log('Creating microprojets...');

  // Get domaines
  const domainesRes = await get('/domaines', t1);
  const domaines    = domainesRes?.domaines || [];

  const findDomaine = (name) => domaines.find(d => d.nom.toLowerCase().includes(name.toLowerCase()))?._id;

  const webId     = findDomaine('web');
  const dataId    = findDomaine('data');
  const devopsId  = findDomaine('devops');
  const mobileId  = findDomaine('mobile');
  const designId  = findDomaine('design');

  const proj1 = webId ? await post('/microprojets', {
    titre: 'Plateforme e-learning open-source',
    description: 'Développer une plateforme de cours en ligne avec Node.js, React et MongoDB. L\'objectif est de créer un MVP fonctionnel avec gestion des utilisateurs, cours vidéo et quizz interactifs.',
    domaineId: webId,
    competencesRequises: ['Node.js', 'React', 'MongoDB', 'Docker'],
    budget: 5000,
  }, t1) : null;

  const proj2 = dataId ? await post('/microprojets', {
    titre: 'Dashboard analytics temps réel',
    description: 'Créer un tableau de bord de visualisation de données en temps réel pour des métriques business. Utilisation de WebSockets pour les mises à jour live.',
    domaineId: dataId,
    competencesRequises: ['Python', 'Machine Learning', 'React', 'PostgreSQL'],
    budget: 3500,
  }, t2) : null;

  const proj3 = devopsId ? await post('/microprojets', {
    titre: 'Infrastructure microservices Kubernetes',
    description: 'Mettre en place une infrastructure de déploiement automatisé pour des microservices Node.js sur Kubernetes avec monitoring Prometheus/Grafana.',
    domaineId: devopsId,
    competencesRequises: ['Docker', 'Kubernetes', 'Node.js', 'CI/CD'],
    budget: 8000,
  }, t4) : null;

  const proj4 = mobileId ? await post('/microprojets', {
    titre: 'App mobile de gestion de tâches',
    description: 'Application mobile React Native pour la gestion de projets en équipe avec synchronisation en temps réel.',
    domaineId: mobileId,
    competencesRequises: ['React', 'TypeScript', 'Node.js'],
    budget: 2500,
  }, t3) : null;

  const proj5 = designId ? await post('/microprojets', {
    titre: 'Refonte UX d\'une app fintech',
    description: 'Repenser l\'expérience utilisateur d\'une application de paiement mobile. Réalisation de wireframes, prototypes Figma et guide de style.',
    domaineId: designId,
    competencesRequises: ['Figma', 'CSS', 'React'],
    budget: 2000,
  }, t3) : null;

  ok(`Created ${5} microprojets\n`);

  // ── 8. Participation aux microprojets ─────────────────────────────
  log('Adding participants to microprojets...');

  const projId1 = proj1?.projet?._id;
  const projId2 = proj2?.projet?._id;
  const projId3 = proj3?.projet?._id;

  if (projId1) {
    await post(`/microprojets/${projId1}/rejoindre`, {}, t3);
    await post(`/microprojets/${projId1}/rejoindre`, {}, t6);
    ok('Sophie & Marc joined e-learning project');
  }
  if (projId2) {
    await post(`/microprojets/${projId2}/rejoindre`, {}, t1);
    ok('Alice joined analytics project');
  }
  if (projId3) {
    await post(`/microprojets/${projId3}/rejoindre`, {}, t2);
    ok('Youssef joined DevOps project\n');
  }

  // ── 9. CVs ────────────────────────────────────────────────────────
  log('Creating CVs...');

  const cv1 = await post('/cvs', {
    titre: 'CV Alice Dupont — Développeuse Full Stack',
    experiences: [
      {
        poste: 'Développeuse Backend Node.js',
        entreprise: 'TechCorp',
        dateDebut: '2022-01-01',
        dateFin: '2024-06-30',
        description: 'Développement d\'APIs REST avec Node.js, Express et MongoDB. Mise en place de pipelines CI/CD.',
      },
      {
        poste: 'Développeuse Full Stack Junior',
        entreprise: 'WebAgency',
        dateDebut: '2020-09-01',
        dateFin: '2021-12-31',
        description: 'Développement de sites web avec React et Node.js pour des clients PME.',
      },
    ],
    formations: [
      { diplome: 'Master Informatique', etablissement: 'Université Paris-Saclay', annee: 2020 },
      { diplome: 'Licence Informatique', etablissement: 'Université Paris-Sud', annee: 2018 },
    ],
    competences: ['JavaScript', 'Node.js', 'React', 'MongoDB', 'Docker', 'Git'],
    langues: ['Français (natif)', 'Anglais (C1)', 'Arabe (B1)'],
    lienLinkedin: 'https://linkedin.com/in/alice-dupont',
  }, t1);

  const cv2 = await post('/cvs', {
    titre: 'CV Youssef Benali — Data Scientist',
    experiences: [
      {
        poste: 'Data Scientist',
        entreprise: 'DataInsights',
        dateDebut: '2021-03-01',
        dateFin: null,
        description: 'Développement de modèles ML pour la prédiction de churn client. Utilisation de Python, Scikit-learn et TensorFlow.',
      },
    ],
    formations: [
      { diplome: 'Master Data Science', etablissement: 'École Polytechnique', annee: 2021 },
    ],
    competences: ['Python', 'Machine Learning', 'TensorFlow', 'PostgreSQL', 'Docker', 'Pandas'],
    langues: ['Français (natif)', 'Arabe (natif)', 'Anglais (B2)'],
  }, t2);

  const cv3 = await post('/cvs', {
    titre: 'CV Sophie Martin — Développeuse Frontend',
    experiences: [
      {
        poste: 'Développeuse Frontend React',
        entreprise: 'DigitalStudio',
        dateDebut: '2021-06-01',
        dateFin: null,
        description: 'Développement d\'interfaces React avec TypeScript. Collaboration avec designers sur Figma.',
      },
    ],
    formations: [
      { diplome: 'Licence Pro Développement Web', etablissement: 'IUT Lyon 1', annee: 2021 },
    ],
    competences: ['React', 'TypeScript', 'CSS', 'Figma', 'Node.js'],
    langues: ['Français (natif)', 'Anglais (B2)'],
    lienLinkedin: 'https://linkedin.com/in/sophie-martin-dev',
  }, t3);

  const cvId1 = cv1?.cv?._id;
  const cvId2 = cv2?.cv?._id;
  const cvId3 = cv3?.cv?._id;

  ok(`Created ${3} CVs\n`);

  // ── 10. Candidatures ──────────────────────────────────────────────
  log('Creating candidatures...');

  if (cvId1 && offreId1) {
    await post('/candidatures', {
      offreId: offreId1,
      cvId: cvId1,
      lettreMotivation: 'Madame, Monsieur,\n\nPassionnée par le développement backend, je suis très intéressée par le poste de Développeuse Node.js Senior. Mon expérience de 3 ans avec Node.js, Express et MongoDB correspond parfaitement à vos besoins.\n\nJe serais ravie de vous présenter mes réalisations lors d\'un entretien.\n\nCordialement, Alice Dupont',
    }, t1);
    ok('Alice applied to Node.js Senior position');
  }

  if (cvId1 && offreId2) {
    await post('/candidatures', {
      offreId: offreId2,
      cvId: cvId1,
      lettreMotivation: 'Très motivée par cette opportunité de travailler dans une startup dynamique. Mon profil Full Stack React/Node.js correspond bien au poste.',
    }, t1);
    ok('Alice applied to Full Stack React position');
  }

  if (cvId2 && offreId3) {
    await post('/candidatures', {
      offreId: offreId3,
      cvId: cvId2,
      lettreMotivation: 'Fort de mon expérience en Data Science et Machine Learning, je suis très intéressé par ce poste. J\'ai travaillé sur des projets similaires en NLP et prédiction.',
    }, t2);
    ok('Youssef applied to Data Scientist position');
  }

  if (cvId3 && offreId2) {
    await post('/candidatures', {
      offreId: offreId2,
      cvId: cvId3,
      lettreMotivation: 'Développeuse Frontend spécialisée React/TypeScript, je suis à la recherche d\'un poste dans une équipe agile et innovante.',
    }, t3);
    ok('Sophie applied to Full Stack React position\n');
  }

  // ── 11. Generate recommandations ─────────────────────────────────
  log('Generating recommandations...');

  if (offreId1) {
    await post(`/recommandations/generate/${offreId1}`, {}, t4);
    ok('Generated recommandations for Node.js offer');
  }
  if (offreId2) {
    await post(`/recommandations/generate/${offreId2}`, {}, t5);
    ok('Generated recommandations for Full Stack React offer');
  }
  if (offreId3) {
    await post(`/recommandations/generate/${offreId3}`, {}, t4);
    ok('Generated recommandations for Data Scientist offer\n');
  }

  // ── Summary ───────────────────────────────────────────────────────
  console.log('\n\x1b[1m\x1b[32m✅ Database seeded successfully!\x1b[0m\n');
  console.log('📊 Summary:');
  console.log('  → 7 users (3 candidats, 2 recruteurs, 2 formateurs)');
  console.log('  → 3 avis');
  console.log('  → 6 offres emploi');
  console.log('  → 4 formations + 3 quizz');
  console.log('  → 3 enrollments');
  console.log('  → 5 microprojets + 3 participations');
  console.log('  → 3 CVs');
  console.log('  → 4 candidatures');
  console.log('  → 3 recommandations générées');

  console.log('\n🔑 Test credentials:');
  console.log('  Candidat:  alice@greenjob.com    / password123');
  console.log('  Candidat:  youssef@greenjob.com  / password123');
  console.log('  Candidat:  sophie@greenjob.com   / password123');
  console.log('  Recruteur: pierre@techcorp.com    / password123');
  console.log('  Recruteur: claire@startup.io      / password123');
  console.log('  Formateur: marc@formation.fr      / password123');
  console.log('  Formateur: emma@formation.fr      / password123');
  console.log('\n  🔴 Superadmin: seed via mongosh (see README)\n');
}

seed().catch((e) => {
  err(`Fatal: ${e.message}`);
  process.exit(1);
});
