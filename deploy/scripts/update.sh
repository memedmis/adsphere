#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/var/www/adsphere"
APP_USER="adsphere"

cd "${APP_DIR}"
sudo -u "${APP_USER}" git pull
sudo -u "${APP_USER}" pnpm install

DB_URL="$(grep -E '^DATABASE_URL=' apps/api/.env | cut -d= -f2- || true)"
if [[ "${DB_URL}" == postgresql* ]]; then
  echo "Applying PostgreSQL migrations..."
  sudo -u "${APP_USER}" pnpm db:prod:migrate:deploy
else
  echo "Applying SQLite schema push (dev/non-prod)..."
  sudo -u "${APP_USER}" pnpm db:push
fi

sudo -u "${APP_USER}" pnpm build

sudo -u "${APP_USER}" pm2 restart adsphere-api adsphere-web
echo "AdSphere updated successfully."
