# Déploiement Fast Food sur Raspberry Pi

## Matériel
- Raspberry Pi 4 ou 5 (2 Go RAM mini)
- microSD 32 Go classe 10
- Alimentation officielle USB-C
- Écran cuisine (tablette, moniteur ou TV)

## Installation

```bash
# 1. Raspberry Pi OS Lite 64-bit, WiFi + SSH configurés au flash.
ssh pi@raspberrypi.local

# 2. Node.js 20 LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -
sudo apt install -y nodejs sqlite3

# 3. Cloner
git clone <url-du-repo> /home/pi/snacktime
cd /home/pi/snacktime

# 4. Dépendances
npm install --production

# 5. Environnement
cp .env.example .env
nano .env
#   PORT=3500
#   ADMIN_PASSWORD=<un mot de passe fort>
#   COOKIE_SECRET=<chaîne aléatoire longue>
#   BASE_URL=http://192.168.1.100:3500
#   NOMBRE_TABLES=20

# 6. Premier démarrage (crée + seed la base automatiquement)
node server.js
# Ctrl+C une fois le démarrage confirmé
```

## IP statique

```bash
sudo nmcli con mod "Wired connection 1" ipv4.addresses 192.168.1.100/24
sudo nmcli con mod "Wired connection 1" ipv4.gateway 192.168.1.1
sudo nmcli con mod "Wired connection 1" ipv4.dns "8.8.8.8"
sudo nmcli con mod "Wired connection 1" ipv4.method manual
sudo nmcli con up "Wired connection 1"
```

## Service systemd

```bash
sudo cp deploy/snacktime.service /etc/systemd/system/
sudo systemctl enable snacktime
sudo systemctl start snacktime
sudo systemctl status snacktime
```

## Backup automatique

```bash
crontab -e
# Ajouter :
0 4 * * * /home/pi/snacktime/scripts/backup.sh
```

## Écran cuisine (kiosk)

```bash
sudo apt install -y chromium-browser
mkdir -p ~/.config/lxsession/LXDE-pi
echo '@chromium-browser --kiosk --noerrdialogs http://localhost:3500/cuisine' \
  >> ~/.config/lxsession/LXDE-pi/autostart
```

## Mise à jour

```bash
cd /home/pi/snacktime
git pull
npm install --production
sudo systemctl restart snacktime
```
