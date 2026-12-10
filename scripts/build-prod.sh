#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Production Build Script - Agrawal Traders POS & Inventory
# Usage: bash scripts/build-prod.sh
# ==============================================================================

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$APP_DIR"

if [ ! -f .env ]; then
  echo "ERROR: .env file not found in $APP_DIR"
  echo "Copy .env.production.example to .env and configure your secrets first."
  exit 1
fi

set -a
# shellcheck disable=SC1091
source .env
set +a

if [ -z "${DATABASE_URL:-}" ] || [ -z "${NEXTAUTH_SECRET:-}" ]; then
  echo "ERROR: DATABASE_URL and NEXTAUTH_SECRET must be set in .env"
  exit 1
fi

echo "[1/4] Installing production dependencies cleanly (npm ci)..."
npm ci --include=dev

echo "[2/4] Generating Prisma Client..."
npx prisma generate

echo "[3/4] Applying pending PostgreSQL migrations..."
npx prisma migrate deploy

echo "[4/4] Building Next.js production bundle..."
npm run build

echo "Build complete. Start or reload with: pm2 reload ecosystem.config.cjs --update-env"
