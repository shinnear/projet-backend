# CRUD manuel GreenJob — collection Postman

Dossier à importer dans Postman pour tester manuellement le CRUD complet des offres de stage.

## Importer

1. Ouvre Postman.
2. **Import** → glisse `GreenJob-CRUD-Manuel.postman_collection.json` (ou *File > Import*).
3. La collection **« GreenJob - CRUD manuel (local sans Docker) »** apparaît dans la barre latérale.
4. Aucun environnement n’est nécessaire : les variables sont dans la collection.

## Variables de la collection

| Variable | Valeur par défaut | Rôle |
|---|---|---|
| `baseUrl` | `http://localhost:8081` | Gateway. Mettre `http://localhost:5173` pour passer par le proxy du frontend. |
| `employerToken` | *(vide)* | Rempli automatiquement par **01 - Connexion / Login EMPLOYER**. |
| `studentToken` | *(vide)* | Rempli par **Login STUDENT**. |
| `employer2Token` | *(vide)* | Rempli par **Login EMPLOYER 2** (tests 403). |
| `adminToken` | *(vide)* | Rempli par **Login ADMIN**. |
| `internshipId` | *(vide)* | Rempli automatiquement lors de la création d’une offre. |
| `applicationId` | *(vide)* | Rempli automatiquement par *08 - LIEN MEET / 1. Lister les candidatures*. |
| `cvUrl` | *(vide)* | Rempli automatiquement par *09 / 1. Upload CV*. |
| `coverLetterUrl` | *(vide)* | Rempli automatiquement par *09 / 3. Upload lettre*. |
| `cvPdfPath` | `C:\Users\rabii\Downloads\3- Normalisation.pdf` | PDF pré-sélectionné dans les champs `file` / `cv` (n’importe quel PDF convient). |
| `nonPdfPath` | `C:\Users\rabii\Downloads\1.txt` | Fichier pré-sélectionné pour le test d’erreur `400 INVALID_FILE_TYPE`. |

## Ordre d’exécution recommandé

1. **01 - Connexion** : exécute au moins *Login EMPLOYER* (et *Login STUDENT* / *EMPLOYER 2* pour les tests de sécurité).
2. **02 - AJOUTER** : *Créer une offre* → l’`_id` est mémorisé dans `internshipId`.
3. **03 - AFFICHER** : liste, offre par ID, filtres, recherche, pagination.
4. **04 - MODIFIER** : PUT puis éventuellement PATCH /close.
5. **05 - SUPPRIMER** : DELETE puis GET de vérification (attendu : 404).
6. **06 - TOUS LES MÉTIERS** : 6 offres créées + 6 filtres + filtre insensible aux accents.
7. **07 - SÉCURITÉ** : 401 / 403 / 400 attendus (les tests verts confirment les refus).
8. **08 - LIEN MEET** : lister les candidatures pour récupérer `applicationId`, puis ajouter le lien `https://meet.google.com/ovb-cecz-fvg`, le voir côté étudiant, l’effacer, et tester les erreurs 400/403.

> Pour le dossier **08**, il faut qu’un étudiant ait déjà postulé à l’offre. Si la liste des candidatures est vide, crée d’abord une candidature via `POST /api/internships/{{internshipId}}/applications` avec le token étudiant.
9. **09 - UPLOAD PDF & MATCHING** : le fichier est **déjà sélectionné** pour toi via la variable `cvPdfPath` (`3- Normalisation.pdf`). Tu n’as qu’à cliquer sur **Send**. Le champ s’appelle **`file`** pour l’upload et **`cv`** pour le matching. `cvUrl` est mémorisé automatiquement pour tester le téléchargement. Pour changer de PDF, modifie uniquement `cvPdfPath` dans les variables de la collection.

## Métiers couverts

- Développeur
- Data / IA
- Designer UX/UI
- Marketing
- Infrastructure / DevOps
- Ressources humaines

Le filtre `?metier=…` est insensible à la casse et aux accents (`developpeur` trouve `Développeur`).

## Prérequis

La stack doit tourner en local : au minimum registre (8761), internship (3007), jobs (3002), auth (3001) et gateway (8081). Voir le `README.md` du projet pour le démarrage sans Docker.
