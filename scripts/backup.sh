#!/bin/bash
# Backup quotidien de la base SQLite Fast Food
# À appeler depuis cron : 0 4 * * * /home/pi/snacktime/scripts/backup.sh

set -euo pipefail

DIR="$(cd "$(dirname "$0")/.." && pwd)"
DB="$DIR/data/snacktime.db"
BACKUP_DIR="$DIR/backups"
DATE=$(date +%Y-%m-%d)
DEST="$BACKUP_DIR/snacktime-$DATE.db"

mkdir -p "$BACKUP_DIR"

if [ ! -f "$DB" ]; then
  echo "Base introuvable: $DB" >&2
  exit 1
fi

# Utilisation de la commande .backup de sqlite3 pour un snapshot cohérent
if command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "$DB" ".backup '$DEST'"
else
  cp "$DB" "$DEST"
fi

# Garder seulement les 30 derniers backups
ls -1t "$BACKUP_DIR"/snacktime-*.db 2>/dev/null | tail -n +31 | xargs -r rm -f

echo "Backup créé: $DEST"
