#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Daily PostgreSQL Backup Script (14-Day Retention)
#
# Cron setup (runs daily at 2:00 AM server time):
#   sudo crontab -e
#   Add this line:
#   0 2 * * * /var/www/agrawal-traders/deploy/scripts/backup-pg.sh >> /var/log/agrawal-traders/backup.log 2>&1
# ==============================================================================

APP_DIR="${APP_DIR:-/var/www/agrawal-traders}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/agrawal-traders}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

if [ -f "$APP_DIR/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  source "$APP_DIR/.env"
  set +a
fi

if [ -z "${DATABASE_URL:-}" ]; then
  echo "[$(date -Iseconds)] ERROR: DATABASE_URL is not set."
  exit 1
fi

# Strip Prisma query params (?schema=public) because pg_dump does not accept them
PG_CONN="${DATABASE_URL%%\?*}"

mkdir -p "$BACKUP_DIR"
STAMP="$(date +%Y%m%d_%H%M%S)"
OUT_FILE="$BACKUP_DIR/agrawal_pos_${STAMP}.dump"

echo "[$(date -Iseconds)] Starting PostgreSQL backup to $OUT_FILE ..."
pg_dump --format=custom --compress=9 --no-owner --no-privileges "$PG_CONN" > "$OUT_FILE"

if [ ! -s "$OUT_FILE" ]; then
  echo "[$(date -Iseconds)] ERROR: Backup file is empty!"
  rm -f "$OUT_FILE"
  exit 1
fi

chmod 600 "$OUT_FILE"
SIZE_HUMAN="$(du -h "$OUT_FILE" | cut -f1)"
echo "[$(date -Iseconds)] Backup succeeded ($SIZE_HUMAN). Pruning backups older than ${RETENTION_DAYS} days..."

find "$BACKUP_DIR" -type f -name "agrawal_pos_*.dump" -mtime "+${RETENTION_DAYS}" -delete
echo "[$(date -Iseconds)] Backup complete."
