#!/usr/bin/env bash
# Pakistan CRM & ERP — one-command web deploy for a fresh Ubuntu 24.04 VM
# (Oracle Cloud Always Free, or any Ubuntu 24.04 server).
#
# HOW TO RUN (on the VM, see DEPLOY-WEB.md):
#   1. Copy the whole pakistan-crm-erp folder to the VM (scp / FileZilla).
#   2. cd ~/pakistan-crm-erp/web-deploy
#   3. sudo bash deploy.sh
#
# SAFE TO RE-RUN: installing Docker twice is a no-op, the .env DOMAIN is only
# written if missing, the Docker data volume (all companies + licenses) is
# never deleted, and `docker compose up -d` just restarts/rebuilds the app.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_SRC="$(dirname "$SCRIPT_DIR")"          # parent dir = app root (server/, public/, package.json)
INSTALL_DIR="/opt/pakcrm"

echo "=== Pakistan CRM & ERP — web deploy ==="

# --- 0. Sanity: must be run from the web-deploy folder inside the app ---
if [ ! -d "$APP_SRC/server" ] || [ ! -f "$APP_SRC/package.json" ] || [ ! -f "$APP_SRC/public/index.html" ]; then
  echo "ERROR: app files not found next to this script."
  echo "Expected: $APP_SRC/server, $APP_SRC/public, $APP_SRC/package.json"
  echo "Copy the WHOLE pakistan-crm-erp folder to the VM, then run:"
  echo "  cd <folder>/web-deploy && sudo bash deploy.sh"
  exit 1
fi

# --- 1. Docker + Compose (skip if already installed) ---
if ! command -v docker >/dev/null 2>&1; then
  echo "--- Installing Docker (official Docker CE) ---"
  apt-get update -qq
  apt-get install -y -qq ca-certificates curl gnupg
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -qq
  apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  systemctl enable --now docker
else
  echo "--- Docker already installed: $(docker --version) ---"
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "ERROR: 'docker compose' plugin is missing after install. Aborting."
  exit 1
fi

# --- 2. Copy app files to /opt/pakcrm (keeps the live copy tidy) ---
echo "--- Copying app files to $INSTALL_DIR ---"
mkdir -p "$INSTALL_DIR"
# rsync if available, else cp. Excludes dev/desktop-only stuff and local data.
if command -v rsync >/dev/null 2>&1; then
  rsync -a --delete \
    --exclude node_modules --exclude data --exclude dist --exclude electron \
    --exclude tests --exclude .git \
    "$APP_SRC"/ "$INSTALL_DIR"/
else
  apt-get update -qq && apt-get install -y -qq rsync
  rsync -a --delete \
    --exclude node_modules --exclude data --exclude dist --exclude electron \
    --exclude tests --exclude .git \
    "$APP_SRC"/ "$INSTALL_DIR"/
fi
cd "$INSTALL_DIR/web-deploy"

# --- 3. Domain: write .env only if DOMAIN is not already set ---
if [ ! -f .env ] || ! grep -q '^DOMAIN=.\+' .env 2>/dev/null; then
  PUBLIC_IP="$(curl -fsSL --max-time 10 https://ifconfig.me 2>/dev/null || curl -fsSL --max-time 10 https://api.ipify.org 2>/dev/null || true)"
  if [ -n "${PUBLIC_IP:-}" ]; then
    echo "DOMAIN=${PUBLIC_IP}.sslip.io" > .env
    echo "--- No domain set: using free address ${PUBLIC_IP}.sslip.io ---"
    echo "    (Later you can put your own domain in $INSTALL_DIR/web-deploy/.env and re-run this script.)"
  else
    echo "ERROR: could not detect the VM public IP and no DOMAIN is set in .env."
    echo "Set it manually:  echo 'DOMAIN=crm.yourdomain.pk' > .env   (or <VM-IP>.sslip.io)"
    echo "Then re-run: sudo bash deploy.sh"
    exit 1
  fi
else
  echo "--- Using existing DOMAIN: $(grep '^DOMAIN=' .env) ---"
fi
DOMAIN="$(grep '^DOMAIN=' .env | cut -d= -f2)"

# --- 4. Build + start (idempotent) ---
echo "--- Building and starting the app ---"
docker compose up -d --build

# --- 5. Wait for the app to answer, then report ---
echo "--- Waiting for the app to start (up to 60s) ---"
for i in $(seq 1 30); do
  if docker compose exec -T app node -e "fetch('http://127.0.0.1:8080/api/meta').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" 2>/dev/null; then
    echo ""
    echo "=============================================="
    echo "  Pakistan CRM & ERP is LIVE on the web!"
    echo "  URL: https://${DOMAIN}"
    echo "=============================================="
    echo ""
    echo "NEXT STEPS (zaruri — pehle ye karein):"
    echo "  1. Open https://${DOMAIN} in your browser."
    echo "  2. FIRST STEP: change the Super Admin password!"
    echo "     Login: admin / admin  ->  Super Admin -> Settings -> Change Admin Credentials"
    echo "     (Ye public server hai — default password rakhna khatarnak hai.)"
    echo "  3. Register your company, then generate its license key in Super Admin -> Licenses."
    echo "  4. Clients open the same link, log in with their company account, paste the license key."
    echo ""
    echo "Useful commands:"
    echo "  Logs:   cd $INSTALL_DIR/web-deploy && sudo docker compose logs -f app"
    echo "  Stop:   sudo docker compose down        (data is kept in the Docker volume)"
    echo "  Backup: sudo docker run --rm -v pakcrm-data:/data -v \$PWD:/backup alpine tar czf /backup/pakcrm-backup.tar.gz -C /data ."
    echo "  Update: copy new app files, then re-run: sudo bash deploy.sh"
    exit 0
  fi
  sleep 2
done

echo ""
echo "WARNING: the app container started but did not answer within 60 seconds."
echo "Check the logs:  cd $INSTALL_DIR/web-deploy && sudo docker compose logs app"
echo "URL (once it is up): https://${DOMAIN}"
exit 1
