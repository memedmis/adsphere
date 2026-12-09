#!/usr/bin/env bash
set -euo pipefail

# AdSphere first-time Ubuntu install (no Docker)
# Usage: sudo bash deploy/scripts/install.sh

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
bash "${SCRIPT_DIR}/ubuntu-setup.sh"

APP_DIR="/var/www/adsphere"
APP_USER="adsphere"

if [ ! -d "${APP_DIR}/.git" ]; then
  echo "Clone your AdSphere repository into ${APP_DIR} before running install."
  exit 1
fi

cd "${APP_DIR}"
sudo -u "${APP_USER}" pnpm install
sudo -u "${APP_USER}" pnpm db:push
sudo -u "${APP_USER}" pnpm db:seed
sudo -u "${APP_USER}" pnpm build

cd "${APP_DIR}/apps/api"
sudo -u "${APP_USER}" pm2 start dist/main.js --name adsphere-api
cd "${APP_DIR}/apps/web"
sudo -u "${APP_USER}" pm2 start "pnpm start" --name adsphere-web

pm2 save
systemctl enable nginx
systemctl restart nginx

echo "AdSphere installed. Configure apps/api/.env and reload PM2."
