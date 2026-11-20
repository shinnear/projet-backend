# GreenJob — Module Stages (100 % Node.js)

Microservices Node.js pour le module **stages / alternance** de GreenJob, avec un
registre de services (type Eureka), une API Gateway à routes explicites, un
service métier complet et un frontend modulaire avec proxy.

> Aucun Spring Boot / Java dans ce dépôt : tout est Node.js (Express + Mongoose).

---

## Architecture

```
                        ┌─────────────────────┐
   navigateur ────────▶ │  frontend (5173)    │  modèles + services + proxy /api
                        └──────────┬──────────┘
                                   │ /api/*
                        ┌──────────▼──────────┐
                        │  api-gateway (8081) │  routes explicites + auth JWT
                        └──────────┬──────────┘
                                   │ discovery (nom logique)
                        ┌──────────▼──────────┐
                        │ registre   (8761)   │  /register /heartbeat /services
                        └──────────┬──────────┘
             ┌─────────────────────┼───────────────────────┐
             │                     │                       │
   ┌─────────▼─────────┐  ┌────────▼────────┐   ┌──────────▼──────────┐
   │ internship (3007) │  │ auth    (3001)  │   │ jobs       (3002)   │
   │ stages, candidat. │  │ users           │   │ companies           │
   │ conventions       │  └─────────────────┘   └─────────────────────┘
   └─────────┬─────────┘  messages (3008) · training (3004) · projects (3005)
             │            · reviews (3006)
             │
        MongoDB (embarquée en mémoire, ou locale via MONGO_URI)
```

## Ports

| Composant            | Port | Rôle |
|----------------------|------|------|
| `eureka-server`      | 8761 | registre de services |
| `internship-service` | 3007 | métier stages/candidatures/conventions |
| `message-service`    | 3008 | messagerie étudiant ↔ employeur |
| `auth-service`       | 3001 | utilisateurs (stub de test) |
| `jobs-service`       | 3002 | entreprises (stub de test) |
| `training-service`   | 3004 | formations (stub de test) |
| `projects-service`   | 3005 | projets (stub de test) |
| `reviews-service`    | 3006 | avis (stub de test) |
| `api-gateway`        | **8081** | point d'entrée unique |
| `frontend`           | 5173 | UI + proxy `/api` |
| MongoDB              | — | embarquée en mémoire (`mongodb-memory-server`), aucune installation |

> **Pourquoi 8081 ?** Le port 8080 est déjà occupé sur cette machine par Oracle
> `TNSLSNR`. Toute la configuration (scripts, VS Code, frontend) utilise donc 8081.

> Les données MongoDB étant en mémoire, elles sont réinitialisées à chaque
> redémarrage. Pour conserver les données, installer MongoDB localement et
> renseigner `MONGO_URI` (ex. `mongodb://localhost:27017/greenjob_internships`).

## Connexion et interfaces par rôle

L'application démarre sur une page de connexion (`login.html`). Le jeton JWT
retourné porte le rôle, et chaque rôle est envoyé vers sa propre interface.

| Compte de démonstration | Mot de passe | Rôle | Interface |
|-------------------------|--------------|------|-----------|
| `employer@greenjob.tn`  | `employer123` | EMPLOYER | `/employer.html` |
| `student@greenjob.tn`   | `student123`  | STUDENT  | `/student.html` |
| `admin@greenjob.tn`     | `admin123`    | ADMIN    | `/admin.html` |

- `GET /` redirige vers l'interface correspondant au jeton, ou vers `login.html`.
- Une page protégée sans jeton renvoie vers `login.html?next=<page>`.
- Mauvais rôle (ex. étudiant sur `/employer.html`) → redirection automatique
  vers l'interface de son propre rôle.
- Bouton **Déconnexion** dans la barre supérieure de chaque interface.

| Interface | Contenu |
|-----------|---------|
| Employeur | publier/fermer/supprimer ses offres, candidatures reçues (retenir / accepter / refuser), conventions (envoyer, signer, annuler) |
| Étudiant  | recherche d'offres, candidature, suivi de ses candidatures, signature de la convention |
| Admin     | services du registre, routes de la gateway, toutes les offres / candidatures / conventions |

## Démarrage (local, sans Docker)

### Première fois : installer les dépendances

```powershell
powershell -ExecutionPolicy Bypass -File .\install-local.ps1
```

### Option A — Depuis VS Code (recommandé)

- Ouvrir le dossier `greenjob` dans VS Code.
- `Ctrl+Shift+P` → **Tasks: Run Task** → **GreenJob: Démarrer (local, sans Docker)**.
  Pour arrêter : **GreenJob: Arrêter**.
- Ou `F5` → **GreenJob: TOUT (sans Docker)** pour lancer les 10 services sous
  le débogueur (utile pour mettre des points d'arrêt). Les fichiers
  `.vscode/tasks.json` et `.vscode/launch.json` contiennent toute la configuration.

### Option B — Depuis PowerShell

```powershell
powershell -ExecutionPolicy Bypass -File .\start-local.ps1
# pour arrêter
powershell -ExecutionPolicy Bypass -File .\start-local.ps1 -Stop
```

Le script attend que chaque service réponde avant de passer au suivant, écrit
les PID dans `.greenjob-local.pids` et les logs dans `%TEMP%\opencode\greenjob`.
`-Stop` n'arrête que les processus lancés par le script (les autres process
Node, y compris ceux de VS Code, ne sont pas touchés).

Les services stages et messages démarrent une MongoDB embarquée
(`mongodb-memory-server`) lorsque `MONGO_URI` est vide, ce qui évite toute
installation.

### URLs utiles

- Frontend : http://localhost:5173
- Gateway  : http://localhost:8081/health
- Routes   : http://localhost:8081/gateway/routes
- Registre : http://localhost:8761/services

## Gateway : routes explicites

Les routes sont déclarées dans un seul fichier :
[`api-gateway/src/config/routes.js`](api-gateway/src/config/routes.js).

| Préfixe             | Service             | Auth |
|---------------------|---------------------|------|
| `/api/internships`  | INTERNSHIP-SERVICE  | `GET` public, le reste JWT |
| `/api/applications` | INTERNSHIP-SERVICE  | JWT |
| `/api/agreements`   | INTERNSHIP-SERVICE  | JWT |
| `/api/auth`         | AUTH-SERVICE        | `POST /login` et `/register` publics |
| `/api/users`        | AUTH-SERVICE        | JWT |
| `/api/jobs`         | JOBS-SERVICE        | `GET` public |
| `/api/companies`    | JOBS-SERVICE        | `GET` public |
| `/api/trainings`    | TRAINING-SERVICE    | `GET` public |
| `/api/projects`     | PROJECTS-SERVICE    | `GET` public |
| `/api/reviews`      | REVIEWS-SERVICE     | `GET` public |

Introspection :

```powershell
curl.exe http://localhost:8081/gateway/routes
curl.exe http://localhost:8081/gateway/services
```

Réponse d'erreur unifiée :

```json
{ "error": { "code": "OFFER_CLOSED", "message": "Internship is not open", "details": [] } }
```

## API du service stages

### Offres

| Méthode | Route | Accès |
|---------|-------|-------|
| `GET`    | `/api/internships?status=&region=&type=&metier=&search=&page=&limit=&sort=` | public |
| `GET`    | `/api/internships/:id` | public |
| `POST`   | `/api/internships` | EMPLOYER / ADMIN |
| `PUT`    | `/api/internships/:id` | propriétaire / ADMIN |
| `PATCH`  | `/api/internships/:id/close` | propriétaire / ADMIN |
| `DELETE` | `/api/internships/:id` | propriétaire / ADMIN |

### Recherche par métier

Chaque offre possède un champ `metier` (ex. `Développeur`, `Data / IA`,
`Designer UX/UI`) renseigné à la publication (avec suggestions dans le
formulaire employeur). Le filtre `GET /api/internships?metier=…` est insensible
à la casse ; le métier fait aussi partie de l'index texte utilisé par `search`.
L'espace étudiant propose un champ « Métier » dans sa recherche d'offres.

### Candidatures

| Méthode | Route | Accès |
|---------|-------|-------|
| `POST`  | `/api/internships/:id/applications` | STUDENT |
| `GET`   | `/api/internships/:id/applications` | propriétaire de l'offre |
| `GET`   | `/api/applications/me` | authentifié |
| `PATCH` | `/api/applications/:id/status` | propriétaire de l'offre |
| `PATCH` | `/api/applications/:id/withdraw` | étudiant concerné |

Côté étudiant, « Postuler » ouvre un **formulaire de candidature** (modale
`<dialog id="applyDialog">`) à remplir avant l'envoi :

| Champ | Obligatoire | Contrôle |
|-------|-------------|----------|
| Nom complet | oui | prérempli, **modifiable** |
| Email | oui | format email |
| Téléphone | oui | `^[+0-9][0-9 ().-]{5,19}$` (ex. `+216 20 123 456`) |
| École / université | oui | 2 caractères minimum |
| Niveau | oui | liste (1ère année → PFE) |
| Spécialité | oui | 2 caractères minimum |
| CV | oui | **import d'un fichier PDF** (5 Mo max), pas un lien |
| Disponible à partir du | non | date ISO |
| Lettre de motivation | oui | **au choix** : texte saisi (30 caractères min., compteur affiché) **ou fichier PDF importé** (5 Mo max) |
| Autorisation de transmission | oui | case à cocher |

Les fichiers sont envoyés via `POST /api/uploads` (multipart, PDF uniquement) ;
le service renvoie `/uploads/<fichier>.pdf` qui est enregistré dans
`Application.cvUrl` / `Application.coverLetterUrl` et servi en lecture par
`GET /uploads/<fichier>.pdf` (routes ajoutées à la table de la gateway et au
proxy du frontend). Les fichiers sont conservés dans `internship-service/uploads`.

Le service enregistre les champs dans `Application`
(`fullName`, `email`, `phone`, `school`, `level`, `specialty`, `cvUrl`,
`availability`, `coverLetter`, `coverLetterUrl`) et revalide le format lorsqu'un
champ est fourni (`400 VALIDATION_ERROR` sinon). Le profil saisi est mémorisé
dans `localStorage` (`greenjob.applicant`) pour préremplir la candidature
suivante.
Le bouton de l'offre reflète ensuite l'état : `Déjà postulé`,
`Candidature refusée` ou `Candidature retirée` (désactivé, l'index unique
`{internshipId, studentId}` interdisant toute nouvelle candidature).

### Pièces jointes

| Méthode | Route | Accès |
|---------|-------|-------|
| `POST`  | `/api/uploads` | STUDENT / ADMIN — fichier PDF, 5 Mo max |
| `GET`   | `/uploads/:fichier` | public (lecture) |

### Conventions

| Méthode | Route | Accès |
|---------|-------|-------|
| `GET`   | `/api/agreements` | ses conventions (ADMIN : toutes) |
| `GET`   | `/api/agreements/by-application/:applicationId` | parties concernées |
| `GET`   | `/api/agreements/:id` | parties concernées |
| `PATCH` | `/api/agreements/:id/send` | entreprise |
| `PATCH` | `/api/agreements/:id/sign` | étudiant ou entreprise (`{"as":"company"}` pour un ADMIN) |
| `PATCH` | `/api/agreements/:id/cancel` | parties concernées |

## Règles métier

| # | Règle | Résultat |
|---|-------|----------|
| R1 | Postuler à une offre fermée / expirée | `409 OFFER_CLOSED` / `OFFER_EXPIRED` |
| R2 | Candidature en double (index unique) | `409 DUPLICATE_APPLICATION` |
| R3 | Seul un STUDENT peut postuler | `403 FORBIDDEN` |
| R4 | Seul l'employeur propriétaire gère l'offre | `403 FORBIDDEN` |
| R5 | Transitions de statut contrôlées | `400 INVALID_TRANSITION` |
| R6 | Acceptation = décrément atomique des places + création de la convention | `places - 1` (offre fermée automatiquement à 0), rollback si échec |
| R7 | Cycle de convention `DRAFT → SENT → SIGNED_BY_* → ACTIVE` | `409` si signature en double |

## Frontend (modèles + services + pages + proxy)

```
frontend/
├── server.js                 # serveur statique + proxy /api, /health, /gateway -> gateway
├── index.html                # redirection selon le rôle
├── login.html                # connexion (+ comptes de démonstration)
├── employer.html             # tableau de bord employeur
├── student.html              # espace étudiant
├── admin.html                # administration
├── css/styles.css
└── js/
    ├── config.js             # API_BASE
    ├── ui.js                 # helpers DOM, badges, top bar, cartes de stats
    ├── auth/
    │   └── session.js        # décodage du JWT, garde de rôle, déconnexion
    ├── models/
    │   ├── Internship.js
    │   ├── Application.js
    │   └── Agreement.js
    ├── services/
    │   ├── apiClient.js      # fetch + JWT + erreurs
    │   ├── authService.js    # login / register / me
    │   ├── internshipService.js
    │   ├── applicationService.js
    │   └── agreementService.js
    └── pages/
        ├── login.js
        ├── employer.js
        ├── student.js
        └── admin.js
```

Le navigateur n'appelle jamais la gateway directement : `/api/*` est proxifié
par `frontend/server.js`, donc pas de CORS et pas d'URL codée en dur.

## Authentification (auth-service)

| Méthode | Route | Accès |
|---------|-------|-------|
| `POST` | `/api/auth/login` | public — renvoie `{ token, user }` |
| `POST` | `/api/auth/register` | public — `STUDENT` ou `EMPLOYER` |
| `GET`  | `/api/auth/me` | JWT |
| `GET`  | `/api/users/:id` | JWT |

## Tests

```powershell
# tests unitaires / intégration du service stages (Jest + Supertest + Mongo mémoire)
cd internship-service
npm test

# scénario end-to-end : registre + gateway + CRUD + conventions + proxy frontend
cd ..
powershell -ExecutionPolicy Bypass -File .\test-scenario.ps1
```

Le scénario vérifie **90 assertions** : enregistrement des 6 services, routes de
la gateway, 401/403/404/409, connexion et profils par rôle, CRUD complet,
transitions, décrément des places, cycle de vie complet de la convention, les
quatre pages du frontend et le proxy `/api`.

## Variables d'environnement

| Variable | Défaut | Utilisée par |
|----------|--------|--------------|
| `PORT` | voir tableau des ports | tous |
| `REGISTRY_URL` | `http://localhost:8761` | gateway, services |
| `SERVICE_HOSTNAME` | `localhost` | services |
| `JWT_SECRET` | `dev-secret-change-me-at-least-32-chars!` | auth-service, internship-service |
| `MONGO_URI` | *(vide → Mongo mémoire)* | internship-service |
| `GATEWAY_URL` | `http://localhost:8081` | frontend |

En production, `JWT_SECRET` doit être fourni (≥ 32 caractères).
