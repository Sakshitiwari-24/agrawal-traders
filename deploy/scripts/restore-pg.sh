#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# PostgreSQL Restore Script
# Usage:
#   sudo bash deploy/scripts/restore-pg.sh /var/backups/agrawal-traders/agrawal_pos_20260401_020000.dump
#   sudo bash deploy/scripts/restore-pg.sh /path/to/file.dump --yes
# ==============================================================================

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <path-to-backup.dump> [--yes]"
  exit 1
fi

BACKUP_FILE="$1"
AUTO_YES="${2:-}"
APP_DIR="${APP_DIR:-/var/www/agrawal-traders}"

if [ ! -f "$BACKUP_FILE" ]; then
  echo "ERROR: Backup file not found: $BACKUP_FILE"
  exit 1
fi

if [ -f "$APP_DIR/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  source "$APP_DIR/.env"
  set +a
fi

if [ -z "${DATABASE_URL:-}" ]; then
  echo "ERROR: DATABASE_URL is not set."
  exit 1
fi

PG_CONN="${DATABASE_URL%%\?*}"

if [ "$AUTO_YES" != "--yes" ]; then
  echo "WARNING: This will OVERWRITE the current PostgreSQL database with: $BACKUP_FILE"
  read -r -p "Type 'RESTORE' to continue: " CONFIRM
  if [ "$CONFIRM" != "RESTORE" ]; then
    echo "Restore aborted."
    exit 1
  fi
fi

if command -v pm2 >/dev/null 2>&1; then
  echo "Stopping PM2 app during database restore..."
  pm2 stop agrawal-traders-pos || true
fi

echo "Restoring database from $BACKUP_FILE ..."
pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$PG_CONN" "$BACKUP_FILE"

if command -v pm2 >/dev/null 2>&1; then
  echo "Starting PM2 app..."
  pm2 start agrawal-traders-pos || true
fi

echo "Database restore finished cleanly."
