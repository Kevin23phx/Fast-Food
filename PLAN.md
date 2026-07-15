# Fast Food V2 — Plan d'implementation

## Vue d'ensemble

Refonte du systeme de commande Fast Food : persistance des donnees, interface admin, gestion du menu dynamique, QR codes imprimables en PDF, et deploiement sur Raspberry Pi.

---

## Phase 1 — Fondations

### 1.1 Initialiser la nouvelle structure du projet

- Reorganiser l'arborescence (voir section Structure du projet)
- Migrer de CommonJS (`require`) vers ESM (`import/export`)
- Ajouter un fichier `.env` pour la configuration (port, mot de passe admin, nom du restaurant, nombre de tables)
- Ajouter `dotenv` comme dependance
- Creer un `.env.example` avec les valeurs par defaut

### 1.2 Base de donnees SQLite

- Installer `better-sqlite3`
- Creer le fichier `src/db/schema.sql` avec les tables suivantes :

```sql
-- Categories du menu
CREATE TABLE categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  nom TEXT NOT NULL,
  ordre INTEGER DEFAULT 0
);

-- Articles du menu
CREATE TABLE articles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  categorie_id INTEGER NOT NULL REFERENCES categories(id),
  nom TEXT NOT NULL,
  prix INTEGER NOT NULL,
  description TEXT,
  disponible INTEGER DEFAULT 1,
  ordre INTEGER DEFAULT 0
);

-- Commandes
CREATE TABLE commandes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mode TEXT NOT NULL CHECK(mode IN ('sur_place', 'emporter')),
  table_num INTEGER,
  client TEXT,
  total INTEGER NOT NULL,
  statut TEXT NOT NULL DEFAULT 'nouvelle',
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- Lignes de commande
CREATE TABLE lignes_commande (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  commande_id INTEGER NOT NULL REFERENCES commandes(id),
  article_id INTEGER NOT NULL REFERENCES articles(id),
  nom TEXT NOT NULL,
  prix INTEGER NOT NULL,
  quantite INTEGER NOT NULL
);
```

- Creer `src/db/index.js` : initialisation de la base, execution du schema au premier lancement
- Creer `src/db/seed.js` : insertion du menu actuel dans la base (migration des donnees hardcodees)

### 1.3 Refactorer le serveur

- Decouper `server.js` en modules :
  - `src/routes/api-menu.js` — GET /api/menu
  - `src/routes/api-commandes.js` — POST /api/commande, GET /api/commandes, PUT /api/commande/:id/statut
  - `src/routes/api-qrcodes.js` — GET /api/qrcodes
  - `src/routes/api-admin.js` — CRUD menu, stats, config
  - `src/routes/pages.js` — servir les pages HTML
- Remplacer le stockage en memoire par des requetes SQLite
- Garder Express (pas besoin de migrer vers Fastify pour ce projet)
- Garder Socket.io pour le temps reel

---

## Phase 2 — Interface admin

### 2.1 Authentification simple

- Route POST `/api/login` : verification mot de passe (bcrypt) contre la valeur dans `.env`
- Cookie de session signe (`cookie-parser` + secret)
- Middleware `authAdmin` qui protege toutes les routes `/admin/*` et `/api/admin/*`
- Page `/admin/login` avec formulaire mot de passe

### 2.2 Dashboard admin

- Page `/admin` avec navigation : Menu, Commandes, QR Codes, Stats
- **Gestion du menu** (`/admin/menu`) :
  - Lister les categories et articles
  - Ajouter / modifier / supprimer un article
  - Activer/desactiver un article (marquer comme indisponible)
  - Reordonner les categories et articles (drag & drop ou fleches)
- **Suivi des commandes** (`/admin/commandes`) :
  - Liste des commandes du jour avec filtres (statut, mode, table)
  - Detail d'une commande
  - Changer le statut
- **Statistiques** (`/admin/stats`) :
  - Chiffre d'affaires du jour / semaine / mois
  - Articles les plus vendus
  - Nombre de commandes par heure (graphique simple avec Chart.js ou juste des barres CSS)
  - Recette par mode (sur place vs emporter)

### 2.3 Protection de la page cuisine

- Ajouter le middleware `authAdmin` sur `/cuisine`
- Ou un mot de passe simplifie (PIN a 4 chiffres) specifique a la cuisine

---

## Phase 3 — QR Codes imprimables

### 3.1 Configuration URL stable

- Ajouter une variable `BASE_URL` dans `.env`
  - En local : `http://192.168.1.100:3500` (IP statique) ou `http://snacktime.local:3500`
  - En production : `https://commander.snacktime.sn`
- Les QR codes utilisent `BASE_URL` au lieu de detecter l'IP dynamiquement
- Garder la detection IP comme fallback si `BASE_URL` n'est pas defini

### 3.2 Generation PDF avec PDFKit

- Installer `pdfkit`
- Route GET `/api/qrcodes/pdf` : genere un PDF contenant tous les QR codes
- Route GET `/api/qrcodes/pdf/:table` : genere un PDF pour une table specifique
- Format de chaque QR code dans le PDF :
  - Dimensions : 80mm x 80mm (tient dans un chevalet de table)
  - Logo Fast Food en haut
  - QR code centre (50mm x 50mm)
  - Numero de table en gros dessous
  - Texte "Scannez pour commander" en bas
- Option : generer en planche A4 (6 QR codes par page) pour impression en lot

### 3.3 QR Code comptoir (commande a emporter)

- Un QR code special dedie aux commandes a emporter, a coller sur le comptoir du restaurant
- URL encodee : `{BASE_URL}/commander?mode=emporter`
- Design du PDF different des QR codes de table :
  - Mention "COMMANDE A EMPORTER" en gros a la place d'un numero de table
  - Icone/illustration "sac a emporter"
  - Texte d'instruction : "Scannez pour commander a emporter"
- Format recommande : A5 plastifie a poser sur le comptoir, ou sticker grand format (15cm x 15cm)
- Flux client :
  1. Le client scanne au comptoir
  2. Il saisit son nom (et optionnellement son numero de telephone)
  3. Il commande depuis son propre telephone
  4. Il paie au comptoir quand la commande est prete
  5. Il recupere la commande au comptoir quand le personnel l'appelle

### 3.4 Page admin QR codes

- Remplacer la page `/qrcodes` actuelle
- Deplacer sous `/admin/qrcodes`
- Deux sections distinctes :
  - **QR Codes Tables** : liste de toutes les tables avec apercu
  - **QR Code Comptoir (Emporter)** : encadre dedie, avec apercu et bouton de telechargement
- Boutons :
  - "Telecharger tous les QR codes tables (PDF planche)"
  - "Telecharger QR table X (PDF individuel)"
  - "Telecharger QR comptoir emporter (PDF)"
- Apercu visuel de chaque QR code sur la page

### 3.5 Gestion des commandes emporter en cuisine

- Sur l'ecran cuisine, les commandes emporter sont **visuellement distinctes** des commandes sur place :
  - Badge colore "EMPORTER" (ex: orange) vs "TABLE X" (ex: bleu)
  - Icone specifique (sac a emporter) en haut de la carte commande
- Chaque carte commande emporter affiche :
  - Le nom du client saisi au scan
  - Numero de commande
  - Heure de commande
  - Liste des articles avec quantites et notes
- Nouveau statut specifique : en plus de `nouvelle → en preparation → prete → terminee`, les commandes emporter ont une etape supplementaire :
  - `prete` : le plat est fait, le personnel peut appeler le client au comptoir
  - `remise` (equivalent de `terminee` pour emporter) : commande remise au client
- Option : un **onglet / filtre** sur l'ecran cuisine pour afficher uniquement les commandes emporter (utile si le restaurant a un poste dedie a l'emballage/remise)
- Notification sonore differente entre nouvelle commande table et nouvelle commande emporter (optionnel)
- Dans la colonne "prete", les commandes emporter apparaissent avec le nom du client bien visible pour pouvoir l'appeler

---

## Phase 4 — Ameliorations UX client

### 4.1 Disponibilite des articles

- Les articles marques `disponible = 0` dans la base sont affiches en grise avec "Indisponible"
- Le bouton d'ajout est desactive pour ces articles
- L'admin peut changer la disponibilite en temps reel → Socket.io notifie les clients connectes

### 4.2 Suivi de commande cote client

- Apres validation, afficher une page de suivi `/commande/:id`
- Le client voit le statut en temps reel : nouvelle → en preparation → prete → terminee
- Notification visuelle quand la commande change de statut (animation + son optionnel)

### 4.3 Ameliorations mineures

- Ajouter un champ "notes" sur chaque ligne de commande (ex: "sans oignon", "bien cuit")
- Vibration du telephone a la validation (API Vibration)
- Bouton +/- plus visible sur mobile

---

## Phase 5 — Robustesse et backup

### 5.1 Gestion d'erreurs

- Middleware Express global de gestion d'erreurs
- Logs dans un fichier rotatif (`pino` + `pino-roll`)
- Afficher une page d'erreur propre cote client

### 5.2 Backup automatique SQLite

- Script `scripts/backup.sh` :
  - Copie `data/snacktime.db` vers `backups/snacktime-YYYY-MM-DD.db`
  - Garde les 30 derniers backups
  - Optionnel : upload vers Google Drive via `rclone`
- Cron job : backup quotidien a 4h du matin

### 5.3 Validation des donnees

- Valider les entrees API avec des schemas simples (fonctions de validation maison, pas de lib lourde)
- Sanitizer les noms clients (trim, limite de longueur)
- Verifier que les article_id existent en base avant d'inserer une commande

---

## Structure du projet

```
snack-time/
├── .env.example              # Variables d'environnement (template)
├── .env                      # Variables d'environnement (ignore par git)
├── .gitignore
├── package.json
├── server.js                 # Point d'entree : charge .env et lance src/app.js
│
├── src/
│   ├── app.js                # Configuration Express, middlewares, Socket.io
│   ├── config.js             # Lecture et validation des variables .env
│   │
│   ├── db/
│   │   ├── index.js          # Connexion SQLite, initialisation schema
│   │   ├── schema.sql        # Creation des tables
│   │   └── seed.js           # Donnees initiales du menu
│   │
│   ├── middleware/
│   │   └── auth.js           # Middleware authentification admin
│   │
│   ├── routes/
│   │   ├── api-menu.js       # GET /api/menu
│   │   ├── api-commandes.js  # CRUD commandes
│   │   ├── api-qrcodes.js    # Generation QR codes + PDF
│   │   ├── api-admin.js      # CRUD menu, stats, login
│   │   └── pages.js          # Servir les fichiers HTML
│   │
│   └── services/
│       ├── commandes.js      # Logique metier commandes (queries SQL)
│       ├── menu.js           # Logique metier menu (queries SQL)
│       ├── stats.js          # Calculs statistiques
│       └── pdf-qrcode.js     # Generation PDF avec PDFKit
│
├── public/
│   ├── css/
│   │   └── style.css         # Styles globaux
│   ├── js/
│   │   ├── client.js         # JS page commande
│   │   ├── cuisine.js        # JS page cuisine
│   │   └── admin.js          # JS pages admin
│   ├── img/
│   │   ├── Logo.jpeg
│   │   ├── hero1.jpeg
│   │   ├── hero2.jpeg
│   │   └── hero3.jpeg
│   ├── index.html            # Landing page
│   ├── commander.html        # Page commande client
│   ├── cuisine.html          # Dashboard cuisine
│   └── admin/
│       ├── login.html        # Connexion admin
│       ├── index.html        # Dashboard admin
│       ├── menu.html         # Gestion du menu
│       ├── commandes.html    # Suivi commandes
│       ├── stats.html        # Statistiques
│       └── qrcodes.html      # Gestion et impression QR codes
│
├── data/
│   └── snacktime.db          # Base SQLite (creee automatiquement, ignoree par git)
│
├── backups/                  # Backups SQLite (ignore par git)
│
├── scripts/
│   ├── backup.sh             # Script de backup
│   └── install-service.sh    # Installation service systemd
│
└── deploy/
    ├── snacktime.service     # Fichier systemd pour Raspberry Pi
    └── README-deploy.md      # Instructions de deploiement
```

---

## Deploiement

### Materiel necessaire

- **Raspberry Pi 4 ou 5** (2 Go RAM minimum)
- Carte microSD 32 Go (classe 10)
- Alimentation USB-C officielle
- Routeur WiFi du restaurant (le Pi se connecte en WiFi ou Ethernet)
- Ecran pour la cuisine (tablette Android, vieux moniteur, ou TV connectee au Pi)

### Installation initiale sur Raspberry Pi

```bash
# 1. Installer Raspberry Pi OS Lite (64-bit) sur la carte SD
# 2. Configurer le WiFi et SSH au premier demarrage

# 3. Se connecter au Pi
ssh pi@raspberrypi.local

# 4. Installer Node.js 20 LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -
sudo apt install -y nodejs

# 5. Cloner le projet
git clone <url-du-repo> /home/pi/snacktime
cd /home/pi/snacktime

# 6. Installer les dependances
npm install --production

# 7. Configurer l'environnement
cp .env.example .env
nano .env
# Remplir : PORT=3500, ADMIN_PASSWORD=..., BASE_URL=http://<IP-STATIQUE>:3500

# 8. Initialiser la base de donnees
node src/db/seed.js

# 9. Tester
node server.js
```

### IP statique sur le Pi

```bash
# Editer la configuration reseau
sudo nmcli con mod "Wired connection 1" ipv4.addresses 192.168.1.100/24
sudo nmcli con mod "Wired connection 1" ipv4.gateway 192.168.1.1
sudo nmcli con mod "Wired connection 1" ipv4.dns "8.8.8.8"
sudo nmcli con mod "Wired connection 1" ipv4.method manual
sudo nmcli con up "Wired connection 1"
```

### Service systemd (demarrage automatique)

Fichier `deploy/snacktime.service` :

```ini
[Unit]
Description=Fast Food - Systeme de commande
After=network.target

[Service]
Type=simple
User=pi
WorkingDirectory=/home/pi/snacktime
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=5
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

Installation :

```bash
sudo cp deploy/snacktime.service /etc/systemd/system/
sudo systemctl enable snacktime
sudo systemctl start snacktime

# Verifier
sudo systemctl status snacktime
```

### Backup automatique (cron)

```bash
# Ajouter au crontab
crontab -e

# Backup quotidien a 4h du matin
0 4 * * * /home/pi/snacktime/scripts/backup.sh
```

### Mise a jour du serveur

```bash
cd /home/pi/snacktime
git pull
npm install --production
sudo systemctl restart snacktime
```

### Ecran cuisine

- **Option 1** : Tablette Android bon marche → ouvrir le navigateur sur `http://192.168.1.100:3500/cuisine`
- **Option 2** : Moniteur/TV branche sur le Pi → installer Chromium en mode kiosk :

```bash
sudo apt install -y chromium-browser
# Ajouter au demarrage (autostart)
echo '@chromium-browser --kiosk --noerrdialogs http://localhost:3500/cuisine' >> ~/.config/lxsession/LXDE-pi/autostart
```

---

## Ordre d'implementation

| Priorite | Phase | Estimation |
|----------|-------|------------|
| 1 | Phase 1 — Fondations (SQLite, structure, refacto) | A faire en premier |
| 2 | Phase 3 — QR Codes PDF | Deblocage immediat pour le restaurant |
| 3 | Phase 2 — Admin (menu dynamique, auth) | Autonomie du gerant |
| 4 | Phase 4 — UX client | Ameliorations progressives |
| 5 | Phase 5 — Robustesse et backup | Avant mise en production |

> **Phase 1 + Phase 3** constituent le MVP : le restaurant peut fonctionner avec des donnees persistantes et des QR codes imprimables. Les autres phases s'ajoutent incrementalement.
