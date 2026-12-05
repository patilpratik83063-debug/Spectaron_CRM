#!/usr/bin/env bash
# Build the web app locally and ship it to the VPS as a new release (atomic symlink switch).
# Usage: SSH_KEY=~/.ssh/spectraon_vps ./deploy/deploy.sh
set -euo pipefail
HOST="${HOST:-root@178.16.138.221}"
KEY="${SSH_KEY:-$HOME/.ssh/spectraon_vps}"
APP_DIR=/var/www/spectraon-crm
REL="$(date +%Y%m%d%H%M%S)"
cd "$(dirname "$0")/../web"

[ -d node_modules ] || npm ci --no-audit --no-fund
npm run build

tar -czf /tmp/spectraon-crm.tgz -C dist .
scp -i "$KEY" /tmp/spectraon-crm.tgz "$HOST:/tmp/spectraon-crm.tgz"
scp -i "$KEY" ../deploy/nginx-spectraon-crm.conf "$HOST:/tmp/nginx-spectraon-crm.conf"

ssh -i "$KEY" "$HOST" bash -s <<REMOTE
set -euo pipefail
mkdir -p $APP_DIR/releases/$REL
tar -xzf /tmp/spectraon-crm.tgz -C $APP_DIR/releases/$REL
ln -sfn $APP_DIR/releases/$REL $APP_DIR/current
# Install nginx site only the first time (certbot later adds the SSL block to it)
if [ ! -f /etc/nginx/sites-available/spectraon-crm ]; then
  cp /tmp/nginx-spectraon-crm.conf /etc/nginx/sites-available/spectraon-crm
  ln -s /etc/nginx/sites-available/spectraon-crm /etc/nginx/sites-enabled/spectraon-crm
fi
nginx -t && systemctl reload nginx
# Keep the 5 most recent releases
ls -1dt $APP_DIR/releases/* | tail -n +6 | xargs -r rm -rf
rm -f /tmp/spectraon-crm.tgz
echo "Deployed release $REL"
REMOTE
