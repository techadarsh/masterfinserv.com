#!/usr/bin/env bash
# Creates .env (readable by you only) with new random secrets and a random admin password. Prints none of them.
# Never changes an existing .env.
#   ./init-env.sh you@example.com
set -euo pipefail
# shellcheck source=lib.sh
source "$(dirname "$(readlink -f "$0")")/lib.sh"

port=${MFS_PORT:-3120}
email=${1:-}
if [[ -e $ENV_FILE ]]; then
  log "$ENV_FILE already exists, left as it is"
  exit 0
fi
[[ $email =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$ ]] || die "give the admin's email address: ./init-env.sh you@example.com"
[[ $port =~ ^[0-9]+$ ]] || die "MFS_PORT must be a number"
command -v openssl >/dev/null || die "openssl is needed"
if docker volume inspect "${PROJECT}_db" >/dev/null 2>&1; then
  die "a database volume ${PROJECT}_db already exists, and new passwords would not open it. Put your old .env back"
fi

umask 077
tmp=$(mktemp "$APP_DIR/.env.XXXXXX")
cat >"$tmp" <<ENV
# Settings of the live site. Keep a private copy. After a change: docker compose up -d
# Put values with spaces in "double quotes"; put values with a \$ in 'single quotes'.
# Version that runs now, written by update.sh
IMAGE_TAG=
APP_PORT=$port
POSTGRES_PASSWORD=$(openssl rand -hex 24)
PAYLOAD_SECRET=$(openssl rand -hex 32)
CRON_SECRET=$(openssl rand -hex 32)
SITE_URL=https://masterfinserv.com
# true only after the owner approves the site
SITE_INDEXABLE=false
# nginx on this server is the one proxy in front of the app
TRUSTED_PROXY_HOPS=1

# First admin, used by the seed only. Empty ADMIN_PASSWORD after your first login.
ADMIN_EMAIL=$email
ADMIN_PASSWORD=$(openssl rand -hex 12)
ADMIN_NAME=Admin

# Email is optional
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
EMAIL_FROM=
EMAIL_FROM_NAME="Master FinServe"
ENV
mv "$tmp" "$ENV_FILE"
mkdir -p "$APP_DIR/backups"
log "created $ENV_FILE. To read the admin password: grep ADMIN_PASSWORD $ENV_FILE"
