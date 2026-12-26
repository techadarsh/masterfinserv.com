#!/usr/bin/env bash
# Puts a backup back. REPLACES the current database (and adds the uploads, if given). Takes a fresh backup first.
#   restore.sh --yes backups/db-....dump [backups/media-....tar.gz]
set -euo pipefail
here=$(dirname "$(readlink -f "$0")")
# shellcheck source=lib.sh
source "$here/lib.sh"
guard_root
[[ ${1:-} == --yes ]] || die "this replaces the live data. Run: restore.sh --yes <db file> [media file]"
db=${2:?give the database backup file}
media=${3:-}
[[ -f $db ]] || die "no such file: $db"
[[ -z $media || -f $media ]] || die "no such file: $media"
command -v pm2 >/dev/null || die "pm2 not found"
load_db_url
pg_restore --list "$db" >/dev/null || die "$db is not a database backup"

"$here/backup.sh"

stopped=0
restart() {
  if ((stopped)); then pm2 restart "$APP_NAME" >/dev/null; fi
}
trap restart EXIT
if pm2 describe "$APP_NAME" >/dev/null 2>&1; then
  pm2 stop "$APP_NAME" >/dev/null
  stopped=1
fi

# Empties our own database, then loads the backup, all or nothing.
export PGOPTIONS="-c client_min_messages=warning"
{
  echo 'drop schema if exists public cascade; create schema public;'
  pg_restore --no-owner --no-acl -f - "$db" | sed '/^CREATE SCHEMA public;$/d'
} | psql -X -q -v ON_ERROR_STOP=1 --single-transaction -o /dev/null
log "database restored from $db"

if [[ -n $media ]]; then
  tar -xzf "$media" -C "$APP_ROOT/shared" --no-same-owner media
  log "uploads restored from $media"
fi
