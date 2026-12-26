#!/usr/bin/env bash
# Puts a backup back. REPLACES the current database (and adds the uploads and documents, if given). Takes a fresh backup first.
#   ./restore.sh --yes backups/db-....dump [backups/media-....tar.gz] [backups/documents-....tar]
# Documents open only with the DOCUMENTS_KEY that was in .env when they came in.
set -euo pipefail
# shellcheck source=lib.sh
source "$(dirname "$(readlink -f "$0")")/lib.sh"
require_setup
[[ ${1:-} == --yes ]] || die "this replaces the live data. Run: ./restore.sh --yes <db file> [media file] [documents file]"
db=${2:?give the database backup file}
[[ -f $db ]] || die "no such file: $db"
media='' documents=''
for f in "${@:3}"; do
  [[ -f $f ]] || die "no such file: $f"
  case $(basename "$f") in
  media-*.tar.gz) media=$f ;;
  documents-*.tar) documents=$f ;;
  *) die "not a backup of uploads or documents: $f" ;;
  esac
done
take_lock 900

# Reads both files to the end before anything is changed.
compose exec -T db pg_restore -f /dev/null <"$db" || die "$db is not a complete database backup"
[[ -z $media ]] || gzip -t "$media" || die "$media is damaged"
[[ -z $documents ]] || tar -tf "$documents" >/dev/null || die "$documents is damaged"

"$APP_DIR/backup.sh"

restart() {
  # A new container, so that no page from before the restore stays in the cache.
  compose up -d --no-deps --force-recreate app && wait_healthy && compose up -d --no-deps cron
}
trap 'restart || log "the app did not come back: docker compose logs app"' EXIT
compose stop app cron

# Empties our own database, then loads the backup, all or nothing.
{
  echo 'set client_min_messages = warning; drop schema if exists public cascade; create schema public;'
  compose exec -T db pg_restore --no-owner --no-acl -f - <"$db" | sed '/^CREATE SCHEMA public;$/d'
} | compose exec -T db psql -U "$PROJECT" -d "$PROJECT" -X -q -v ON_ERROR_STOP=1 --single-transaction -o /dev/null
log "database restored from $db"

if [[ -n $media ]]; then
  compose run --rm --no-deps -T --entrypoint tar app -C /app -xzf - media <"$media"
  log "uploads restored from $media"
fi
if [[ -n $documents ]]; then
  compose run --rm --no-deps -T --entrypoint tar app -C /app -xf - private-documents <"$documents"
  log "documents restored from $documents"
fi

trap - EXIT
restart || die "the app did not come back: docker compose logs app"
log "restore finished, the site is up"
