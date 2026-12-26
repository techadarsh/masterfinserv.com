#!/usr/bin/env bash
# Creates .env (readable by you only) with new random secrets and a random admin password. Prints none of them.
# In an existing .env it only adds settings that a newer version needs. It never changes a value that is there.
#   ./init-env.sh you@example.com    first install
#   ./init-env.sh                    after an update (update.sh calls this by itself)
set -euo pipefail
# shellcheck source=lib.sh
source "$(dirname "$(readlink -f "$0")")/lib.sh"

port=${MFS_PORT:-3120}
email=${1:-}

# Papers that are already encrypted open only with the key they were made with, so a second key must never be made.
no_documents_yet() {
  docker volume inspect "${PROJECT}_db" >/dev/null 2>&1 || return 0
  local n
  # shellcheck disable=SC2016 # $$ is for PostgreSQL
  n=$(compose exec -T db psql -U "$PROJECT" -d "$PROJECT" -X -A -t -v ON_ERROR_STOP=1 -c "
    select case when to_regclass('public.document_requests') is null then 0
      else (xpath('/row/n/text()', query_to_xml(
        'select (select count(*) from document_requests) + (select count(*) from authenticators) as n', false, true, '')))[1]::text::int end" </dev/null) ||
    die "cannot look into the database. Start it first: docker compose up -d db"
  [[ $n == 0 ]]
}

if [[ -e $ENV_FILE ]]; then
  if [[ -n $(env_get DOCUMENTS_KEY) ]]; then
    log "$ENV_FILE has every setting, left as it is"
    exit 0
  fi
  command -v openssl >/dev/null || die "openssl is needed"
  no_documents_yet || die "DOCUMENTS_KEY is missing, but there are documents that were locked with it. Put the line back from your private copy of .env. A new key cannot open them"
  # Before the rest, so that the file has a line end even when someone edited it by hand.
  [[ -z $(tail -c 1 "$ENV_FILE") ]] || echo >>"$ENV_FILE"
  env_set DOCUMENTS_KEY "k1:$(openssl rand -hex 32)"
  log "added DOCUMENTS_KEY to $ENV_FILE. It locks customers' documents."
  log "NOW copy .env to a safe place outside this server. If the key is lost, nobody can open the documents again"
  log "to use it: docker compose up -d"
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
# Locks customers' documents. If it is lost, nobody can open them again: keep a copy outside this server.
DOCUMENTS_KEY=k1:$(openssl rand -hex 32)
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
log "keep a copy of this file outside this server. Without its DOCUMENTS_KEY nobody can open customers' documents again"
