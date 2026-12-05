#!/usr/bin/env bash
# Build the web app locally and ship it to the VPS as a new release (atomic symlink switch).
# Usage: SSH_KEY=~/.ssh/spectraon_vps ./deploy/deploy.sh
set -euo pipefail
HOST="${HOST:-root@178.16.138.221}"
KEY="${SSH_KEY:-$HOME/.ssh/spectraon_vps}"
APP_DIR=/var/www/spectraon-crm
REL="$(date +%Y%m%d%H%M%S)"
cd "$(dirname "$0")/../web"

# Production must talk to Supabase (Google sign-in). Refuse to ship a backend-less build.
if ! grep -qE '^VITE_SUPABASE_ANON_KEY=.+' .env.production 2>/dev/null; then
  echo "ERROR: web/.env.production has no Supabase anon key. Run: SUPABASE_ACCESS_TOKEN=sbp_... bash scripts/supabase-connect.sh" >&2
  exit 1
fi

[ -d node_modules ] || npm ci --no-audit --no-fund
npm run build

tar -czf /tmp/spectraon-crm.tgz -C dist .
scp -i "$KEY" /tmp/spectraon-crm.tgz "$HOST:/tmp/spectraon-crm.tgz"
scp -i "$KEY" ../deploy/nginx-spectraon-crm.conf "$HOST:/tmp/nginx-spectraon-crm.conf"
scp -i "$KEY" ../server/index.mjs "$HOST:/var/www/spectraon-crm/api/index.mjs"
scp -i "$KEY" ../deploy/ecosystem.config.cjs "$HOST:/var/www/spectraon-crm/api/ecosystem.config.cjs"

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
# /api → billing API (idempotent: only added if missing)
if ! grep -q "location /api/" /etc/nginx/sites-available/spectraon-crm; then
  python3 - <<'PY'
p = "/etc/nginx/sites-available/spectraon-crm"
s = open(p).read()
block = """    # Billing API (Razorpay) — Node on 127.0.0.1:3140 via pm2
    location /api/ {
        proxy_pass http://127.0.0.1:3140;
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 30s;
        client_max_body_size 1m;
    }

"""
s = s.replace("    # Hashed build assets", block + "    # Hashed build assets", 1)
open(p, "w").write(s)
PY
fi
# Billing API process
if [ -f /etc/spectraon-crm/api.env ]; then
  pm2 startOrReload /var/www/spectraon-crm/api/ecosystem.config.cjs --update-env >/dev/null && pm2 save >/dev/null
fi
nginx -t && systemctl reload nginx
# Keep the 5 most recent releases
ls -1dt $APP_DIR/releases/* | tail -n +6 | xargs -r rm -rf
rm -f /tmp/spectraon-crm.tgz
echo "Deployed release $REL"
REMOTE
