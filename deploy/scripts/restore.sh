#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage: sudo bash deploy/scripts/restore.sh /var/backups/adsphere/adsphere-YYYYMMDD-HHMMSS.sql"
  exit 1
fi

DUMP_FILE="$1"
sudo -u postgres psql -c "DROP DATABASE IF EXISTS adsphere;"
sudo -u postgres psql -c "CREATE DATABASE adsphere OWNER adsphere;"
sudo -u postgres psql adsphere < "${DUMP_FILE}"

cd /var/www/adsphere
sudo -u adsphere pm2 restart adsphere-api
echo "Database restored from ${DUMP_FILE}"
