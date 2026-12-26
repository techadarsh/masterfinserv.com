#!/usr/bin/env bash
# Saves the database, uploads and customers' documents into backups/. Deletes backups older than 14 days, and keeps
# only the 3 newest copies of the documents, which are large.
#   ./backup.sh [--db-only]
# The files hold customers' personal data. Copy them to another computer and keep them private.
# The documents stay encrypted in there. DOCUMENTS_KEY is NOT part of a backup: keep a copy of .env in another place.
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
failed=0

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

  # A version from before the documents feature has no such folder (after a rollback).
  if compose config --volumes | grep -qx documents; then
    size=$(compose run --rm --no-deps -T --entrypoint du app -sm /app/private-documents </dev/null | cut -f1)
    free=$(df -Pm "$out" | awk 'NR==2 {print $4}')
    if ((free < size + 2048)); then
      log "ERROR: the documents need ${size} MB, but only ${free} MB are free. They were NOT backed up" >&2
      failed=1
    else
      # Encrypted files do not get smaller, so no gzip.
      compose run --rm --no-deps -T --entrypoint tar app -C /app --exclude='*.part' -cf - private-documents </dev/null >"$out/documents-$stamp.tar.part" || (($? == 1))
      tar -tf "$out/documents-$stamp.tar.part" >/dev/null
      mv "$out/documents-$stamp.tar.part" "$out/documents-$stamp.tar"
      log "documents -> $out/documents-$stamp.tar"
    fi
    # While files are missing on the disk, an older copy may be the only good one.
    if curl -fsS --max-time 20 "http://127.0.0.1:$(app_port)/api/health" 2>/dev/null | grep -q '"documents":"ok"'; then
      find "$out" -maxdepth 1 -type f -name 'documents-*.tar' | sort -r | tail -n +4 | while read -r old; do rm -f -- "$old"; done
    else
      log "documents need attention (see /api/health), so older copies are kept"
    fi
  fi
fi

find "$out" -maxdepth 1 -type f \( -name 'db-*.dump' -o -name 'media-*.tar.gz' -o -name 'documents-*.tar' -o -name '*.part' \) -mtime +13 -delete
exit "$failed"
