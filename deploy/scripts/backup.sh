#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="/var/backups/adsphere"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
mkdir -p "${BACKUP_DIR}"

echo "Backing up PostgreSQL..."
sudo -u postgres pg_dump adsphere > "${BACKUP_DIR}/adsphere-${TIMESTAMP}.sql"

echo "Backing up settings..."
tar -czf "${BACKUP_DIR}/settings-${TIMESTAMP}.tar.gz" -C /var/www/adsphere apps/api/.env apps/web/.env.local 2>/dev/null || true

echo "Backup complete: ${BACKUP_DIR}"
