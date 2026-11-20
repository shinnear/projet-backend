# Tests Postman - GreenJob (local, sans Docker)

Collection de tests API (CRUD + securite) pour la stack GreenJob lancee localement avec `start-local.ps1` ou VS Code.

## Fichiers

| Fichier | Role |
|---|---|
| `GreenJob.postman_collection.json` | 65 requetes, 7 dossiers, assertions automatiques. **Autonome** : les variables (baseUrl, comptes, tokens, ids) sont definies dans la collection, aucun environnement n'est necessaire. |
| `GreenJob.postman_environment.json` | Optionnel : meme valeurs dans un environnement, si vous preferiez cette organisation |
| `assets/cv-test.pdf` | CV PDF utilise par les tests upload et matching |

## 1. Demarrer la stack

```powershell
cd "C:\Users\rabii\OneDrive\Desktop\rabi3 - Copie\greenjob"
powershell -ExecutionPolicy Bypass -File .\start-local.ps1
```

Attendre les messages « pret » du script (gateway sur 8081, frontend sur 5173).

## 2. Importer dans Postman

1. Ouvrir Postman.
2. **Import** (bouton en haut a gauche) -> glisser les 2 fichiers JSON, ou *File > Import*. Le seul fichier indispensable est la collection.
3. (Optionnel) En haut a droite, choisir l'environnement **`GreenJob - Local`**.
4. Cliquer sur la collection **`GreenJob - API Local (CRUD + Tests)`**.

## 3. Lancer les tests

- Bouton **Run** (fleche) sur la collection -> *Run GreenJob - API Local*.
- Cocher *Run in order* (les ids crees servent aux dossiers suivants).
- Resultat attendu : **tous les tests verts** (~150 assertions).

Ne pas lancer un dossier isole sauf le 01 : les dossiers 03 a 07 ont besoin des tokens et des identifiants crees avant.

## 4. Lancer en ligne de commande (CI)

```powershell
cd "C:\Users\rabii\OneDrive\Desktop\rabi3 - Copie\greenjob\postman"
npx --yes newman run GreenJob.postman_collection.json --reporters cli
```

(L'option `-e GreenJob.postman_environment.json` est facultative : la collection contient deja ses variables.)

## Dossiers et couverture

| Dossier | Contenu |
|---|---|
| 01 - Sante & Infrastructure | gateway, registre Eureka, frontend, proxy, 404 |
| 02 - Authentification | login 3 roles, `me`, inscription, doublon, 401 |
| 03 - Stages (CRUD) | create, list, search metier, read, update, close, delete, 403/400 |
| 04 - Candidatures & Conventions | postuler, doublon, `me`, retrait, shortlist, Meet, acceptation, convention DRAFT -> SENT -> signee -> ACTIVE -> annulee |
| 05 - Messagerie | creer conversation, lister, lire, repondre, historique, message vide |
| 06 - Upload PDF & Matching | upload CV, telechargement, matching, 403 employeur |
| 07 - Securite transversale | token invalide, role insuffisant, 404, id Mongo invalide, CORS |

## Variables

Config (environnement) : `baseUrl`, `frontendUrl`, `registryUrl`, comptes de demo, `cvPdfPath`.
Runtime (remplies par les tests) : `studentToken`, `employerToken`, `adminToken`, `internshipId`, `applicationId`, `agreementId`, `threadId`, `cvUrl`, etc.

Si vous changez le port du frontend ou de la gateway, modifiez `frontendUrl` / `baseUrl` dans l'environnement.
