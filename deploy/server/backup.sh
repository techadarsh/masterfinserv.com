#!/usr/bin/env bash
# Saves the database and uploads into backups/ and deletes backups older than 14 days.
#   ./backup.sh [--db-only]
# The files hold customers' personal data. Copy them to another computer and keep them private.
set -euo pipefail
# shellcheck source=lib.sh
source "$(dirname "$(readlink -f "$0")")/lib.sh"
require_setup
[[ ${1:-} == '' || ${1:-} == --db-only ]] || die "unknown option: $1"
take_lock 900
umask 077
out=$APP_DIR/backups
mkdir -p "$out"
stamp=$(date -u +%Y%m%d-%H%M%S)

# Written under a .part name first, so a half-made file is never mistaken for a backup.
compose exec -T db pg_dump -U "$PROJECT" -Fc "$PROJECT" </dev/null >"$out/db-$stamp.dump.part"
mv "$out/db-$stamp.dump.part" "$out/db-$stamp.dump"
log "database -> $out/db-$stamp.dump"

if [[ ${1:-} != --db-only ]]; then
  # tar exits with 1 when a file changed while it was read; the archive is still good.
  compose run --rm --no-deps -T --entrypoint tar app -C /app -czf - media </dev/null >"$out/media-$stamp.tar.gz.part" || (($? == 1))
  gzip -t "$out/media-$stamp.tar.gz.part"
  mv "$out/media-$stamp.tar.gz.part" "$out/media-$stamp.tar.gz"
  log "uploads  -> $out/media-$stamp.tar.gz"
fi

find "$out" -maxdepth 1 -type f \( -name 'db-*.dump' -o -name 'media-*.tar.gz' -o -name '*.part' \) -mtime +13 -delete
