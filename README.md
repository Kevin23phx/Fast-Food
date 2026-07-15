# Fast Food

Système de commande en ligne pour restaurants et snacks. Les clients commandent depuis leur table via QR code, la cuisine reçoit les commandes en temps réel, et le gérant pilote tout depuis un tableau de bord.

## Fonctionnalités

**Côté client**
- Scan du QR code de table → menu → commande en quelques clics
- Suivi en temps réel du statut de la commande (lien unique par commande)
- Mode sur place (numéro de table) ou à emporter (prénom)

**Écran cuisine**
- Affichage instantané des nouvelles commandes via WebSocket
- Mise à jour du statut en un clic (nouvelle → en préparation → prête → remise)
- Reconnexion automatique en cas de coupure réseau

**Admin**
- Gestion du menu (catégories & articles, disponibilité, ordre d'affichage)
- Historique des commandes filtrable par date
- Statistiques : chiffre d'affaires, articles populaires, répartition horaire
- Génération et export PDF des QR codes (par table, par lot, comptoir emporter)
- Configuration du nombre de tables

## Stack technique

| Couche | Technologie |
|--------|-------------|
| Backend | Node.js 20+, Express 5, ES modules |
| Temps réel | Socket.io 4 |
| Base de données | SQLite via better-sqlite3 (mode WAL) |
| Auth | Cookies httpOnly signés HMAC-SHA256 avec TTL |
| Frontend | HTML/CSS/JS vanilla (pas de build step) |

## Démarrage rapide

```bash
# 1. Dépendances
npm install

# 2. Configuration
cp .env.example .env
# Éditer .env (voir section Variables d'environnement)

# 3. Lancer
npm start
```

La base de données est créée et pré-remplie automatiquement au premier lancement.

URLs disponibles après démarrage :

```
http://localhost:3500/          → Page d'accueil
http://localhost:3500/cuisine   → Écran cuisine
http://localhost:3500/admin     → Tableau de bord admin
```

## Variables d'environnement

| Variable | Défaut | Description |
|----------|--------|-------------|
| `PORT` | `3500` | Port d'écoute |
| `NODE_ENV` | `development` | Environnement (`production` active les validations) |
| `ADMIN_PASSWORD` | `changeme` | Mot de passe admin |
| `CUISINE_PIN` | `1234` | Code PIN cuisine (4 chiffres) |
| `COOKIE_SECRET` | *(valeur dev)* | Clé de signature des sessions (min. 32 caractères) |
| `RESTAURANT_NAME` | `Fast Food` | Nom affiché dans l'interface |
| `NOMBRE_TABLES` | `20` | Nombre de tables |
| `BASE_URL` | *(auto-détecté)* | URL publique pour la génération des QR codes |
| `CLUSTER` | — | Mettre `1` pour activer le mode multi-processus |

En mode `production`, le serveur refuse de démarrer si `ADMIN_PASSWORD`, `COOKIE_SECRET` ou `CUISINE_PIN` ont encore leurs valeurs par défaut.

## API

### Public

| Méthode | Route | Description |
|---------|-------|-------------|
| `GET` | `/api/menu` | Menu complet (catégories + articles) |
| `POST` | `/api/commande` | Créer une commande |
| `GET` | `/api/commande/:id?t=<token>` | Détail d'une commande (token requis) |
| `GET` | `/healthz` | Health check |

### Cuisine (cookie `st_cuisine`)

| Méthode | Route | Description |
|---------|-------|-------------|
| `POST` | `/api/cuisine/login` | Authentification PIN *(limité à 10 essais / 15 min)* |
| `GET` | `/api/commandes` | Commandes actives |
| `PUT` | `/api/commande/:id/statut` | Mettre à jour le statut |

### Admin (cookie `st_admin`)

| Méthode | Route | Description |
|---------|-------|-------------|
| `POST` | `/api/admin/login` | Authentification *(limité à 10 essais / 15 min)* |
| `GET/POST/PUT/DELETE` | `/api/admin/articles` | Gestion des articles |
| `GET/POST/PUT/DELETE` | `/api/admin/categories` | Gestion des catégories |
| `GET` | `/api/admin/commandes` | Historique des commandes |
| `GET` | `/api/admin/stats` | Statistiques (CA, top articles, horaires) |
| `GET/PUT` | `/api/admin/settings` | Paramètres (nombre de tables) |
| `GET` | `/api/qrcodes/pdf` | Export PDF de tous les QR codes |

## Événements Socket.io

| Événement | Direction | Description |
|-----------|-----------|-------------|
| `nouvelle-commande` | Serveur → cuisine | Nouvelle commande créée |
| `maj-commande` | Serveur → cuisine + client | Statut mis à jour |
| `menu-maj` | Serveur → tous | Menu modifié |
| `join-order` | Client → serveur | S'abonner au suivi d'une commande (token requis) |

## Déploiement (Raspberry Pi / Linux)

Voir [`deploy/README-deploy.md`](deploy/README-deploy.md) pour le guide complet (systemd, IP statique, mode kiosque Chromium, sauvegarde automatique).

Résumé :

```bash
# Installer comme service systemd
sudo cp deploy/snacktime.service /etc/systemd/system/
sudo systemctl enable snacktime
sudo systemctl start snacktime
```

Le service redémarre automatiquement en cas de plantage.

## Structure du projet

```
├── public/              # Frontend (HTML, CSS, JS vanilla)
│   ├── admin/           # Pages admin
│   ├── commander.html   # Interface de commande client
│   ├── cuisine.html     # Écran cuisine
│   └── suivi.html       # Suivi de commande
├── src/
│   ├── app.js           # Application Express + Socket.io
│   ├── config.js        # Configuration & validation
│   ├── db/
│   │   ├── schema.sql   # Schéma SQLite
│   │   ├── index.js     # Init DB + migrations
│   │   └── seed.js      # Données d'exemple
│   ├── middleware/
│   │   ├── auth.js      # Sessions HMAC, requireAdmin, requireCuisine
│   │   └── rate-limit.js # Sliding window rate limiter
│   ├── routes/          # Handlers Express (admin, cuisine, commandes, qrcodes)
│   └── services/        # Logique métier (commandes)
├── server.js            # Point d'entrée (mode cluster optionnel)
├── scripts/backup.sh    # Script de sauvegarde DB
└── .env.example         # Template de configuration
```

## Sécurité

- Tokens de session signés HMAC-SHA256 (scope + issued + TTL — tous les champs signés)
- Comparaison en temps constant (`crypto.timingSafeEqual`) pour les tokens et le PIN
- Rate limiting sur les endpoints de login (10 req / 15 min par IP)
- Token d'accès unique par commande (empêche l'énumération des commandes)
- Validation en production des secrets par défaut (fail-fast au démarrage)
- Cookies `httpOnly; SameSite=Strict`
- Arrêt propre sur SIGTERM/SIGINT (fermeture DB avant exit)

## Licence

Usage interne — tous droits réservés.
