#!/usr/bin/env bash
# One-time: connect Vistaleads.in to Supabase using YOUR personal access token.
#
#   SUPABASE_ACCESS_TOKEN=sbp_xxx bash scripts/supabase-connect.sh
#   # optional, enables Google sign-in in the same run:
#   SUPABASE_ACCESS_TOKEN=sbp_xxx GOOGLE_CLIENT_ID=xxx.apps.googleusercontent.com GOOGLE_CLIENT_SECRET=xxx bash scripts/supabase-connect.sh
#
# Never prints a key. Writes:
#   web/.env.production              (public URL + anon key, gitignored)
#   server: /etc/spectraon-crm/api.env  (service_role key, mode 600) via SSH
set -euo pipefail

REF="zaaxxdgprzobrvrbnvkw"
SB_URL="https://${REF}.supabase.co"
APP="https://app.vistaleads.in"
SSH_HOST="${SSH_HOST:-root@178.16.138.221}"
SSH_KEY="${SSH_KEY:-$HOME/.ssh/spectraon_vps}"
: "${SUPABASE_ACCESS_TOKEN:?Usage: SUPABASE_ACCESS_TOKEN=sbp_... bash scripts/supabase-connect.sh}"

cd "$(dirname "$0")/.."
MGMT="https://api.supabase.com/v1/projects/${REF}"
auth=(-H "Authorization: Bearer ${SUPABASE_ACCESS_TOKEN}" -H "Content-Type: application/json")
PY=$(command -v python || command -v python3)

case "$SUPABASE_ACCESS_TOKEN" in
  sbp_*) ;;
  *) echo "ERROR: SUPABASE_ACCESS_TOKEN must be your real token (starts with sbp_), not a placeholder." >&2; exit 1 ;;
esac

echo "1/6  Checking project access…"
PROJECT_JSON=$(curl -sS -w '
%{http_code}' "${auth[@]}" "$MGMT")
code=${PROJECT_JSON##*$'
'}; PROJECT_JSON=${PROJECT_JSON%$'
'*}
case "$code" in
  200) ;;
  401) echo "ERROR: Supabase rejected the token (401). It may be mistyped, revoked or expired. Create a new one: Supabase → Account → Access Tokens." >&2; exit 1 ;;
  403|404) echo "ERROR: This token can't access project $REF (HTTP $code). Use a token from the account that owns the project." >&2; exit 1 ;;
  *) echo "ERROR: Supabase Management API returned HTTP $code." >&2; exit 1 ;;
esac
printf '%s' "$PROJECT_JSON" | "$PY" -c "import sys,json; d=json.load(sys.stdin); print('     project:', d.get('name'), '| region:', d.get('region'), '| status:', d.get('status'))"

echo "2/6  Fetching API keys (not printed)…"
KEYS_JSON=$(curl -fsS "${auth[@]}" "$MGMT/api-keys?reveal=true")
pick() { # $1 = anon|service
  printf '%s' "$KEYS_JSON" | "$PY" -c "
import sys, json
want = sys.argv[1]
keys = json.load(sys.stdin)
legacy = {'anon': 'anon', 'service': 'service_role'}[want]
modern = {'anon': 'publishable', 'service': 'secret'}[want]
for k in keys:
    if k.get('name') == legacy and k.get('api_key'):
        print(k['api_key']); sys.exit()
for k in keys:
    if k.get('type') == modern and k.get('api_key') and '·' not in k['api_key']:
        print(k['api_key']); sys.exit()
sys.exit('missing ' + want + ' key')
" "$1"
}
ANON_KEY=$(pick anon)
SERVICE_KEY=$(pick service)
echo "     anon key: found (${#ANON_KEY} chars) · service key: found (${#SERVICE_KEY} chars)"

echo "3/6  Writing web/.env.production…"
printf 'VITE_SUPABASE_URL=%s\nVITE_SUPABASE_ANON_KEY=%s\n' "$SB_URL" "$ANON_KEY" > web/.env.production
echo "     done (gitignored)"

echo "4/6  Installing service key on the billing server…"
printf 'SUPABASE_URL=%s\nSUPABASE_SERVICE_ROLE_KEY=%s\n' "$SB_URL" "$SERVICE_KEY" | ssh -i "$SSH_KEY" "$SSH_HOST" '
  set -e; f=/etc/spectraon-crm/api.env
  umask 077; grep -v "^SUPABASE_" "$f" > "$f.new" || true; cat >> "$f.new"; mv "$f.new" "$f"; chmod 600 "$f"
  pm2 delete spectraon-crm-api >/dev/null 2>&1 || true
  env -u ALLOWED_ORIGINS -u SUPABASE_URL -u SUPABASE_SERVICE_ROLE_KEY pm2 start /var/www/spectraon-crm/api/ecosystem.config.cjs >/dev/null && pm2 save >/dev/null
  echo "     api.env updated ($(wc -l < "$f") lines, mode $(stat -c %a "$f")), billing API restarted"'

# Google OAuth client: use env vars, or the client_secret_*.json downloaded from Google Cloud (project root)
if [ -z "${GOOGLE_CLIENT_ID:-}" ]; then
  GJSON=$(ls client_secret_*.json 2>/dev/null | head -1 || true)
  if [ -n "$GJSON" ]; then
    GOOGLE_CLIENT_ID=$("$PY" -c "import json,sys; d=json.load(open(sys.argv[1])); print((d.get('web') or d.get('installed'))['client_id'])" "$GJSON")
    GOOGLE_CLIENT_SECRET=$("$PY" -c "import json,sys; d=json.load(open(sys.argv[1])); print((d.get('web') or d.get('installed'))['client_secret'])" "$GJSON")
    export GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET
    echo "     Google OAuth client loaded from $GJSON"
  fi
fi

echo "5/6  Updating Supabase Auth settings…"
BODY=$("$PY" - "$APP" <<'PY'
import json, os, sys
app = sys.argv[1]
body = {
    "site_url": app,
    "uri_allow_list": f"{app}/**,https://vistaleads.in/**,https://www.vistaleads.in/**",
    "external_phone_enabled": False,
    "external_email_enabled": False,
}
cid, sec = os.environ.get("GOOGLE_CLIENT_ID"), os.environ.get("GOOGLE_CLIENT_SECRET")
if cid and sec:
    body.update({"external_google_enabled": True, "external_google_client_id": cid, "external_google_secret": sec})
print(json.dumps(body))
PY
)
curl -fsS -X PATCH "${auth[@]}" "$MGMT/config/auth" -d "$BODY" | "$PY" -c "
import sys, json
d = json.load(sys.stdin)
print('     site_url        :', d.get('site_url'))
print('     redirect URLs   :', d.get('uri_allow_list'))
print('     google sign-in  :', 'ENABLED' if d.get('external_google_enabled') else 'not enabled yet (add GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET and re-run)')
print('     email / phone   :', 'off' if not d.get('external_email_enabled') and not d.get('external_phone_enabled') else 'still on')"

echo "6/6  Verifying database tables…"
for t in organizations members leads calls call_insights tasks knowledge_base teams payments; do
  code=$(curl -s -o /dev/null -w "%{http_code}" "$SB_URL/rest/v1/$t?select=id&limit=1" -H "apikey: $ANON_KEY" -H "Authorization: Bearer $ANON_KEY")
  printf '     %-16s %s\n' "$t" "$([ "$code" = 200 ] && echo OK || echo "MISSING (HTTP $code), run supabase/setup.sql")"
done

echo
echo "All set. Tell Claude 'connected' to deploy app.vistaleads.in with Google sign-in."
