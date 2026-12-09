#!/usr/bin/env bash
set -euo pipefail

API_URL="${API_URL:-http://127.0.0.1:4000/api/v1/health}"
REDIS_HOST="${REDIS_HOST:-127.0.0.1}"

echo "==> API health"
curl -fsS "${API_URL}" | head -c 200
echo

echo "==> Redis ping"
redis-cli -h "${REDIS_HOST}" ping

echo "==> PostgreSQL"
sudo -u postgres psql -c "SELECT 1" adsphere >/dev/null && echo "postgresql: ok"

echo "==> PM2"
pm2 status

echo "All checks completed."
