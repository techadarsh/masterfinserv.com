#!/usr/bin/env bash
# Creates the folders and shared/.env with fresh random secrets. Never overwrites an existing .env.
# Run as the user that will run the app.
set -euo pipefail
# shellcheck source=lib.sh
source "$(dirname "$(readlink -f "$0")")/lib.sh"
guard_root
umask 077

mkdir -p "$APP_ROOT/releases" "$APP_ROOT/shared/media" "$APP_ROOT/backups" "$APP_ROOT/logs" ||
  die "cannot create $APP_ROOT. First: sudo install -d -o $(id -un) -g $(id -gn) $APP_ROOT"

if [[ -e $ENV_FILE ]]; then
  log "$ENV_FILE already exists, left as it is"
  exit 0
fi
command -v openssl >/dev/null || die "openssl is needed"
db_password=$(openssl rand -hex 24)
cat >"$ENV_FILE" <<ENV
# Settings of the live site. Put quotes around any value that has spaces. See .env.example for the meaning of each.
DATABASE_URL=postgres://$DB_NAME:$db_password@127.0.0.1:5432/$DB_NAME
PAYLOAD_SECRET=$(openssl rand -hex 32)
CRON_SECRET=$(openssl rand -hex 32)
SITE_URL=https://masterfinserv.com
SITE_INDEXABLE=false
TRUSTED_PROXY_HOPS=1
PORT=3400
MEDIA_DIR=$APP_ROOT/shared/media
# Full path of a Node 24 binary, only if the server's own node is older
NODE_BIN=

# First admin, used by seed.sh
ADMIN_EMAIL=
ADMIN_PASSWORD=
ADMIN_NAME="Admin"

# Email is optional
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
EMAIL_FROM=
EMAIL_FROM_NAME="Master FinServe"
ENV
log "created $ENV_FILE. Now open it and fill in ADMIN_EMAIL and ADMIN_PASSWORD."
