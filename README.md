# GreenJob — Microservices Backend (Docker + Consul + API Gateway)

A polyrepo-style microservices backend built with **Node.js + Express + MongoDB**, registered in **HashiCorp Consul** for service discovery, fronted by a **custom API Gateway**, fully dockerised and started with a single `docker compose` command.

---

## Architecture

```
Client (Postman / frontend :80)
      │
      ▼
API Gateway :3000 ── JWT validation ─► resolve healthy instance via Consul ─► proxy
      │                        ▲ health/service?passing=true
      ├──► user-service        :3001  → users_db         (mongo-users)
      ├──► offre-service       :3002  → offres_db        (mongo-offres)
      ├──► formation-service   :3003  → formations_db    (mongo-formations)
      ├──► microprojet-service :3004  → microprojets_db  (mongo-microprojets)
      └──► candidature-service :3005  → candidatures_db (mongo-candidatures)
                                   ▲
Consul :8500 (registry + 10s health checks on /health) ────┘
```

Every microservice registers itself in Consul at startup (`SERVICE_ADDRESS` = container DNS name), exposes `/health` returning `200 UP` only when its MongoDB connection is live, and deregisters cleanly on SIGINT/SIGTERM. The gateway holds **no static service URLs**: each request asks Consul for a passing instance (`router: () => resolve(service)`), which also gives free random load-balancing across replicas.

### Inter-service calls (REST + shared `SERVICE_TOKEN` header)

| Caller | Calls | Purpose |
|---|---|---|
| offre-service | `GET /internal/users/:id`, `GET /internal/users` | verify recruiter / fetch candidats for recommandations |
| microprojet-service | `GET /internal/users/:id` | verify participant before rejoindre |
| candidature-service | `GET /internal/users/:id`, `GET /internal/offres/:id` | verify candidate and active offer before applying |

### Services & models

| Service | Port | Consul name | Models |
|---|---|---|---|
| api-gateway | 3000 | api-gateway | — |
| user-service | 3001 | user-service | User, Avis |
| offre-service | 3002 | offre-service | Offre, Recommandation |
| formation-service | 3003 | formation-service | Formation, Quiz, QuizAttempt |
| microprojet-service | 3004 | microprojet-service | Domaine, MicroProjet, MicroprojetLocal*, Categorie |
| candidature-service | 3005 | candidature-service | CV, Candidature |

\* `MicroprojetLocal` lives in its own `microprojets_local` collection and powers the ecological-scoring / duplicate-detection endpoints; the main `MicroProjet` model keeps the project lifecycle (domaine, participants, rejoindre/quitter).

---

## Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed and running
- [Postman](https://www.postman.com/downloads/) for API testing

Sanity checks (lab step 9):

```bash
docker --version
docker compose version
docker info
```

---

## Root `.env` (optional overrides)

```env
JWT_SECRET=change_this_to_a_strong_random_secret
SERVICE_TOKEN=change_this_to_a_strong_internal_token
MAILTRAP_TOKEN=your_mailtrap_api_token        # user-service welcome/reset emails
EMAIL_FROM_ADDRESS=hello@demomailtrap.co
EMAIL_FROM_NAME=GreenJob
FRONTEND_URL=http://localhost:80
```

Defaults in `docker-compose.yml` are fine for local dev — **not for production**.

---

## Docker Workshop — build, run, observe, stop

### Start everything with one command

```bash
docker compose build        # build the Node images (node:22-alpine + npm ci)
docker compose up -d        # start all containers in the background
docker compose ps           # container status
```

Shorthand: `docker compose up -d --build`.

This starts **13 containers**: Consul, 5 MongoDB (`mongo:8`, mongosh ping healthchecks), 5 business services, the API gateway, and the nginx frontend. Services wait for `consul` and their own MongoDB to be **healthy** before booting.

### Logs

```bash
docker compose logs -f                      # everything, live
docker compose logs -f consul
docker compose logs -f user-service
docker compose logs -f offre-service
docker compose logs -f formation-service
docker compose logs -f microprojet-service
docker compose logs -f candidature-service
docker compose logs -f api-gateway
```

### Verification checklist (lab step 12)

| Target | URL / command | Expected |
|---|---|---|
| Consul UI | http://localhost:8500 | dashboard reachable |
| Consul catalog | http://localhost:8500/v1/catalog/services | all five services + `api-gateway` + `consul` listed |
| Passing instances | http://localhost:8500/v1/health/service/user-service?passing=true (repeat per service name) | one non-empty entry each |
| Gateway health | http://localhost:3000/health | `{"status":"UP"}` |
| Service health | http://localhost:3001/health … :3005/health | HTTP 200 `{"status":"UP"}` |
| Gateway routing | `POST http://localhost:3000/api/auth/register` (see Postman) | 201 — proxied to user-service via Consul |
| Frontend | http://localhost:80 | GreenJob SPA, `/api` proxied to the gateway |

Business routes are exercised through the gateway at `http://localhost:3000/api/...` — import `postman_collection.json` (folders 00 → 15) and run it; tokens and IDs chain automatically. Seeded demo data: `node seed/seed.js` (run from `seed/` against the running gateway).

### Stop / clean

```bash
docker compose down        # stop containers, keep data volumes
docker compose down -v     # also delete MongoDB volumes (WARNING: data loss)
docker compose up -d --build   # rebuild after any code change
docker system prune        # remove stopped containers / unused images
```

### Troubleshooting (lab part 5, adapted)

| Symptom | Likely cause | Fix |
|---|---|---|
| `ECONNREFUSED localhost:8500` | `localhost` resolves to the container itself | set `CONSUL_HOST=consul` (already the compose default) |
| `MongoNetworkError` / Mongo ECONNREFUSED | wrong URI or DB not ready | URI is `mongodb://mongo-<svc>:27017/<db>`; compose gates startup on the mongosh healthcheck |
| Consul shows service `critical` | health check can't reach the container | `SERVICE_ADDRESS=<container-name>` and listeners bind `0.0.0.0` — both already configured |
| Gateway answers 503 | no healthy instance registered yet / wrong logical name | watch `docker compose logs -f <service>` for `[consul] … registered`, then check the Consul UI |
| Gateway answers 502 | proxy network error (service crashed mid-request) | inspect the target service logs |
| `EADDRINUSE` | host port already taken | change the **left** side of the `ports:` mapping only |
| `npm ci` fails in build | missing/inconsistent `package-lock.json` | run `npm install --package-lock-only --legacy-peer-deps` in that service folder, rebuild |

Adaptations kept deliberately: MongoDB volumes retain their original names (`mongo-users-data`, …) so seeded data survives; the gateway stays on host port **3000** (frontend nginx and the Postman collection target it); MongoDB ports are not published to the host — services reach them over the `micro-net` Docker network.

---

## API Routes (all through the gateway on :3000)

Except `POST /api/auth/register|login|forgot-password|reset-password`, every route requires `Authorization: Bearer <token>`. The gateway verifies the JWT and forwards identity as `x-user-id` / `x-user-role`.

### Auth / Users / Avis / Backoffice — user-service

| Method | Path | Access | Description |
|---|---|---|---|
| POST | /api/auth/register | Public | register (blocks `superadmin` role) |
| POST | /api/auth/login | Public | login → JWT |
| POST | /api/auth/forgot-password | Public | emails a reset link (Mailtrap) |
| POST | /api/auth/reset-password | Public | `{ token, newPassword }` |
| PUT | /api/auth/change-password | Auth | `{ currentPassword, newPassword }` |
| GET | /api/users | Auth | paginated/search/filter/sort list |
| GET/PUT/DELETE | /api/users/:id | Auth/Owner | profile read / update / soft-archive |
| POST/GET/PUT/DELETE | /api/avis… | Auth/Author | reviews (one per author+target, no self-review) |
| GET | /api/backoffice/stats · /users | superadmin | dashboard, full user list incl. inactive |
| POST | /api/backoffice/users | superadmin | create any role incl. superadmin |
| PUT | /api/backoffice/users/:id/toggle-active · /role | superadmin | activate/archive, change role |
| DELETE | /api/backoffice/users/:id | superadmin | hard delete |

`GET /api/users` query params: `page, limit (≤100), search (nom/prenom/email), role, isActive (superadmin), sortBy (createdAt|nom|prenom|email), sortOrder (asc|desc)`.

### Offres & Recommandations — offre-service

`GET /api/offres` (+ filters, pagination), `GET/PUT/DELETE /api/offres/:id`, `POST /api/offres` (recruteur), `PATCH /api/offres/:id/close|reopen`, stats: `GET /api/offres/stats`, `GET /api/offres/mes-stats` (recruteur). Expired offers auto-close at startup and hourly. Recommandations: `POST /api/recommandations/generate/:offreId`, `GET /api/recommandations/offre/:offreId`, `GET /api/recommandations/me` (candidat), plus per-id get/recalculate/delete and per-offre stats/delete-all.

### Formations & Quizzes — formation-service

| Method | Path | Access | Description |
|---|---|---|---|
| GET | /api/trainings | Auth | list/filter formations |
| GET/PUT/DELETE | /api/trainings/:id | Auth / formateur | read / update / delete |
| POST | /api/trainings | formateur | create |
| GET | /api/trainings/:id/pdf | Auth | download course PDF |
| POST | /api/trainings/:id/pdf | formateur | upload course PDF (multipart) |
| POST | /api/trainings/:id/chat | Auth | Gemini chat about the course (rate-limited) |
| GET | /api/quizzes | Auth | list quizzes |
| GET/PUT/DELETE | /api/quizzes/:id | Auth / formateur | read / update / delete |
| POST | /api/quizzes | formateur | create |
| POST | /api/quizzes/:id/submit | Auth | graded submission |
| GET | /api/quizzes/attempts/:attemptId/certificate | Auth | certificate PDF |

### Domaines, MicroProjets & Categories — microprojet-service

Domaines: full CRUD (`/api/domaines`), 10 seeded at startup. Main microprojets: list/filter, detail, create (verified owner), owner update/delete, `POST /:id/rejoindre|quitter`, `GET /:id/participants`. Ecological/local stack: `GET /api/microprojets/recherche|tri|statistiques|pagination|filtre`, `POST /api/microprojets/verifier-doublons`, `POST /api/microprojets/calculer-score`, `PUT /api/microprojets/:id/score-ecologique`, plus CRUD over `MicroprojetLocal`. Categories CRUD at `/api/categories`.

### CVs & Candidatures — candidature-service

CVs: `POST /api/cvs` (auto-generates PDF), `GET /api/cvs/user/:userId` (paginated + filters competence/langue/analyse), `GET /api/cvs/:id/pdf`, `POST /api/cvs/:id/analyse` (cached IA analysis, 1/min), owner update/delete (blocked when used by a candidature). Candidatures: submit (cross-validates user + active offer + CV ownership, unique per user+offer), lists per candidat/offre, `GET /:id`, `PUT /:id/statut` (recruteur: vue/acceptée/rejetée, notifies by email), withdraw while `envoyée`, and stats endpoints (`/statistiques/candidat|recruteur`, `/offre/:id/statistiques`).

---

## Roles

| Role | Highlights |
|---|---|
| candidat | browse, enroll + submit quizzes, build CVs, apply, join microprojets |
| recruteur | manage offres, generate recommandations, review candidatures + statuses |
| formateur | manage formations, quizzes, course PDFs, certificates |
| superadmin | everything + backoffice (stats, user management, role/archive/hard-delete) |

---

## Seeding the first Superadmin

Superadmins cannot self-register. Insert one directly, then log in at `/api/auth/login`:

```bash
docker exec -it mongo-users mongosh users_db
```

Generate a valid bcrypt hash for your chosen password and insert:

```js
db.users.insertOne({
  nom: "Super", prenom: "Admin",
  email: "superadmin@app.com",
  password: "<bcrypt-hash-of-admin123>",   // docker exec user-service node -e "require('bcryptjs').hash('admin123',10).then(console.log)"
  role: "superadmin", isActive: true, competences: [], avatar: "",
  createdAt: new Date(), updatedAt: new Date()
})
```

Current seeded credentials: `superadmin@app.com` / `admin123` — change the password immediately via `PUT /api/auth/change-password`. More superadmins can then be created through `POST /api/backoffice/users`.

---

## Project structure

```
backend project/
├── docker-compose.yml            # Consul + 5 Mongo + 5 services + gateway + frontend
├── postman_collection.json       # folders 00 → 15, auto-chained tokens/IDs
├── seed/                         # node seed/seed.js → demo data through the gateway
├── api-gateway/                  # src/config/consul.js, src/routes/proxy.js, middleware/auth.js
├── user-service/                 # auth, avis, internal, backoffice + emailService (Mailtrap)
├── offre-service/                 # offres, recommandations, internal + utils/query.js
├── formation-service/            # controller/ + services/ (Gemini chat, certificates, PDFs)
├── microprojet-service/          # domaines, microprojets (+ ecological local stack)
└── candidature-service/          # CVs (PDF/IA), candidatures (stats, notifications)
```

Each app folder ships `Dockerfile` (node:22-alpine, `npm ci --omit=dev --legacy-peer-deps`, `NODE_ENV=production`, `CMD ["npm","start"]`), `.dockerignore`, and a `package-lock.json` consistent with its `package.json` so image builds are reproducible.

---

## Environment variables (per service `.env` for local runs)

| Variable | Used by | Notes |
|---|---|---|
| PORT | all | 3000 gateway, 3001–3005 services |
| MONGO_URI | 5 services | e.g. `mongodb://localhost:27017/users_db` locally |
| JWT_SECRET | gateway + services | gateway signs verification; services use it for the direct-JWT fallback |
| CONSUL_HOST / CONSUL_PORT | all | `localhost:8500` locally, `consul:8500` in compose |
| SERVICE_ADDRESS | 5 services + gateway | address announced to Consul health checks |
| SERVICE_TOKEN | user/offre/microprojet/candidature | guards `/internal/*` routes |
| USER_SERVICE_URL / OFFRE_SERVICE_URL | offre/microprojet/candidature | internal REST base URLs |
| MAILTRAP_TOKEN, EMAIL_FROM_ADDRESS, EMAIL_FROM_NAME, FRONTEND_URL | user-service | transactional emails |

> **Security:** replace `JWT_SECRET` and `SERVICE_TOKEN` with strong random values before any real deployment; never commit secrets.

---

## Contributing — git workflow

Repo: https://github.com/shinnear/projet-backend (branch `main`).

```bash
git clone https://github.com/shinnear/projet-backend.git
cd projet-backend
copy .env.example .env      # set JWT_SECRET / SERVICE_TOKEN / MAILTRAP_TOKEN
docker compose up -d --build
```

After pulling changes: `git pull` then `docker compose up -d --build` when service code changed, plain `docker compose up -d` for compose-only changes.

---

## Validation criteria (workshop)

1. `docker compose up -d --build` brings the whole architecture up.
2. All five services appear **passing** in the Consul UI / catalog and stay passing.
3. `/health` returns 200 UP on :3001–:3005 and the gateway on :3000.
4. Business routes remain reachable **through the gateway** (`/api/...`) — verified by the Postman collection run.
5. Stopping a service makes Consul mark it critical and the gateway answer 503 (no healthy instance) — restart restores routing without any code or config change.
