#!/usr/bin/env bash
# Saves this app's database and uploads into $APP_ROOT/backups and deletes backups older than 14 days.
#   backup.sh [--db-only]
# The files hold customers' personal data. Copy them to another computer and keep them private.
set -euo pipefail
# shellcheck source=lib.sh
source "$(dirname "$(readlink -f "$0")")/lib.sh"
guard_root
[[ -f $ENV_FILE ]] || die "$ENV_FILE not found"
[[ ${1:-} == '' || ${1:-} == --db-only ]] || die "unknown option: $1"
load_db_url
umask 077
out=$APP_ROOT/backups
mkdir -p "$out"
stamp=$(date -u +%Y%m%d-%H%M%S)

# Written under a .part name first, so a half-made file is never mistaken for a backup.
pg_dump -Fc -f "$out/db-$stamp.dump.part"
mv "$out/db-$stamp.dump.part" "$out/db-$stamp.dump"
log "database -> $out/db-$stamp.dump"

if [[ ${1:-} != --db-only && -d $APP_ROOT/shared/media ]]; then
  tar -czf "$out/media-$stamp.tar.gz.part" -C "$APP_ROOT/shared" media
  mv "$out/media-$stamp.tar.gz.part" "$out/media-$stamp.tar.gz"
  log "uploads  -> $out/media-$stamp.tar.gz"
fi

find "$out" -maxdepth 1 -type f \( -name 'db-*.dump' -o -name 'media-*.tar.gz' -o -name '*.part' \) -mtime +13 -delete
