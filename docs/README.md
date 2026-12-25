# Run App
````
cd ..
cd c:/Users/slmac/.codex/.chatgpt-projects/g-p-6b233b5692ec8191b9209df2e86e037e/project-flow
export DB_URL='jdbc:mariadb://db88511.public.databaseasp.net:3306/db88511'
export DB_USER='db88511'
export DB_PASSWORD='eL-2X!8a=7iW'
export JSON_IMPORT_ENABLED=false
./mvnw spring-boot:run
````
ttttt

# Connect Accounts
``{
"email": "user@example.com",
"password": "pppaaassspo1212"
}
``
tttttt

# Project Flow Mobile

Frontend mobile-first en HTML, CSS, Bootstrap 5 et JavaScript natif. Il se connecte au backend Project Flow sans modifier celui-ci.

## Démarrage

1. Démarrez l’API Spring Boot sur le port `8080`.
2. Dans ce dossier, installez Vite une fois avec `npm install`.
3. Lancez `npm run dev`.
4. Ouvrez sur le téléphone l’adresse réseau affichée par Vite, sur le même Wi-Fi.

Vite relaie `/api/*` vers `http://localhost:8080` et retire l’en-tête `Origin` pour éviter le refus CORS du backend. Gardez le frontend et l’API sur le même ordinateur. Le frontend utilise le chemin relatif `/api/v1`; aucune adresse API ne doit être saisie dans le navigateur.

## Fonctionnalités

- Connexion et création de compte (`/api/v1/auth/login`, `/register`)
- Vue mobile avec compteurs, projets, tâches et groupes
- Lecture et opérations de création, modification et suppression via l’API
- Identifiants générés automatiquement au prochain numéro disponible dans la liste
- Sélection de projet pour une tâche, filtrable par groupe puis catégorie
- Session JWT conservée localement sur l’appareil
- Manifest PWA conservé à la racine publiée, icônes PNG 192/512 et service worker pour mettre en cache la coquille de l’application, sans mettre en cache les réponses API

L’installation PWA sur Android nécessite un contexte sécurisé HTTPS (ou `localhost`). En HTTP sur une adresse locale du type `192.168.x.x`, l’application reste utilisable dans le navigateur, mais le navigateur refusera l’installation PWA. Il faut servir cette application depuis HTTPS pour afficher l’invite d’installation. Bootstrap est chargé depuis jsDelivr, donc sa feuille de style nécessite Internet.

## API ciblée

`POST /api/v1/auth/login` et `/register`; CRUD sur `/projects`, `/tasks`, `/groups`, `/categories`. Les listes paginées Spring (`content`) et les identifiants explicites attendus par le backend sont pris en charge.
