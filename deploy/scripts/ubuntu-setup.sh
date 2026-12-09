#!/usr/bin/env bash
set -euo pipefail

# AdSphere Ubuntu Server Setup
# Run as root: sudo bash deploy/scripts/ubuntu-setup.sh

APP_DIR="/var/www/adsphere"
APP_USER="adsphere"
NODE_MAJOR=22

echo "==> Updating system packages"
apt-get update
apt-get upgrade -y

echo "==> Installing base packages"
apt-get install -y curl git build-essential nginx ufw

echo "==> Installing Node.js ${NODE_MAJOR}.x LTS"
curl -fsSL https://deb.nodesource.com/setup_${NODE_MAJOR}.x | bash -
apt-get install -y nodejs

echo "==> Installing pnpm and PM2 globally"
npm install -g pnpm pm2

echo "==> Installing PostgreSQL"
apt-get install -y postgresql postgresql-contrib

echo "==> Installing Redis"
apt-get install -y redis-server
systemctl enable redis-server
systemctl start redis-server

echo "==> Creating application user"
id -u ${APP_USER} &>/dev/null || useradd -m -s /bin/bash ${APP_USER}

echo "==> Creating PostgreSQL database and user"
sudo -u postgres psql <<EOF
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${APP_USER}') THEN
    CREATE USER ${APP_USER} WITH PASSWORD 'CHANGE_ME_STRONG_PASSWORD';
  END IF;
END
\$\$;
SELECT 'CREATE DATABASE adsphere OWNER ${APP_USER}'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'adsphere')\gexec
GRANT ALL PRIVILEGES ON DATABASE adsphere TO ${APP_USER};
EOF

echo "==> Creating log directory"
mkdir -p /var/log/adsphere
chown -R ${APP_USER}:${APP_USER} /var/log/adsphere

echo "==> Creating application directory"
mkdir -p ${APP_DIR}
chown -R ${APP_USER}:${APP_USER} ${APP_DIR}

echo "==> Configuring UFW firewall"
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

echo ""
echo "Setup complete. Next steps:"
echo "1. Clone repository to ${APP_DIR}"
echo "2. Copy .env.example to apps/api/.env and apps/web/.env.local"
echo "3. Run: cd ${APP_DIR} && pnpm install && pnpm build"
echo "4. Run: cd ${APP_DIR}/apps/api && pnpm db:push"
echo "5. Start PM2: pm2 start deploy/ecosystem.config.cjs"
echo "6. Save PM2: pm2 save && pm2 startup"
echo "7. Copy deploy/nginx/adsphere.conf to /etc/nginx/sites-available/adsphere"
echo "8. Enable site: ln -s /etc/nginx/sites-available/adsphere /etc/nginx/sites-enabled/"
echo "9. Test and reload nginx: nginx -t && systemctl reload nginx"
