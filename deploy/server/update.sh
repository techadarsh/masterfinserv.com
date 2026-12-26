#!/usr/bin/env bash
# Installs a release. Goes back to the previous version by itself when the new one is not healthy.
#   ./update.sh                                   download the newest release from GitHub
#   ./update.sh path/masterfinserv-images.tar.zst  use a file you copied here (SHA256SUMS next to it)
#   ./update.sh --rollback                        go back to the version before this one
set -euo pipefail
# shellcheck source=lib.sh
source "$(dirname "$(readlink -f "$0")")/lib.sh"

RELEASE_URL=${MFS_RELEASE_URL:-https://github.com/techadarsh/masterfinserv.com/releases/download/server-build}
ARCHIVE=masterfinserv-images.tar.zst
FILES=server-files.tar.gz
KEEP=3

require_setup
command -v curl >/dev/null || die "curl not found"
take_lock 0
umask 077

state=$APP_DIR/state
incoming=$state/incoming
history=$state/history # versions that passed the health check, oldest first
mkdir -p "$state"
touch "$history"
rm -rf -- "$incoming"
mkdir -p "$incoming"

previous=$(env_get IMAGE_TAG)
target='' switched=0 done_ok=0

running_ok() { [[ -n $previous && -f $APP_DIR/compose.yml ]] && HEALTH_TIMEOUT=10 wait_healthy; }

start_app() {
  compose up -d --wait --wait-timeout 120 db &&
    compose up -d --no-deps app &&
    wait_healthy &&
    compose up -d --no-deps --remove-orphans cron
}

remove_images() {
  local repo
  for repo in masterfinserv-app masterfinserv-seed; do
    docker image rm "$repo:$1" >/dev/null 2>&1 || true
  done
}

cleanup() {
  local code=$?
  trap - EXIT
  if ((!done_ok)); then
    if ((switched)); then
      log "the new version failed. Last lines of its log:"
      compose logs --no-log-prefix --tail 30 app >&2 || true
      if [[ -n $previous ]]; then
        cp "$state/compose.prev" "$APP_DIR/compose.yml"
        env_set IMAGE_TAG "$previous"
        if start_app; then log "ROLLED BACK to $previous, the site is up"; else log "rolled back to $previous but it is NOT healthy: docker compose logs app"; fi
        log "the database backup taken before the update is in $APP_DIR/backups"
      else
        compose stop app cron >/dev/null 2>&1 || true
        compose rm -f app cron >/dev/null 2>&1 || true
        env_set IMAGE_TAG ''
        log "first start failed: the app is stopped"
      fi
    fi
    if [[ -n $target && $target != "$previous" ]] && ! grep -qx "$target" "$history"; then remove_images "$target"; fi
    log "UPDATE FAILED"
  fi
  rm -rf -- "$incoming"
  exit "$code"
}
trap cleanup EXIT
trap 'exit 130' INT TERM HUP

archive='' files='' digest=''
case ${1:-} in
--rollback)
  target=$(awk -v c="$previous" '$0 == c { print before; exit } { before = $0 }' "$history")
  [[ -n $target && -f $state/compose-$target.yml ]] || die "there is no older version to go back to"
  for repo in masterfinserv-app masterfinserv-seed; do
    docker image inspect "$repo:$target" >/dev/null 2>&1 || die "image $repo:$target is gone"
  done
  ;;
'')
  log "downloading from $RELEASE_URL"
  curl -fsSL --retry 3 -o "$incoming/SHA256SUMS" "$RELEASE_URL/SHA256SUMS"
  digest=$(awk -v f="$ARCHIVE" '$2 == f { print $1 }' "$incoming/SHA256SUMS")
  [[ -n $digest ]] || die "SHA256SUMS does not list $ARCHIVE"
  if [[ $digest == "$(cat "$state/archive.sha256" 2>/dev/null || true)" ]] && running_ok; then
    done_ok=1
    log "already up to date ($previous)"
    exit 0
  fi
  curl -fL --retry 3 --no-progress-meter -o "$incoming/$FILES" "$RELEASE_URL/$FILES"
  curl -fL --retry 3 --progress-bar -o "$incoming/$ARCHIVE" "$RELEASE_URL/$ARCHIVE"
  archive=$incoming/$ARCHIVE files=$incoming/$FILES
  ;;
-*) die "unknown option: $1" ;;
*)
  archive=$(readlink -f "$1")
  [[ -f $archive && $(basename "$archive") == "$ARCHIVE" ]] || die "give the path of $ARCHIVE"
  [[ -f $(dirname "$archive")/SHA256SUMS ]] || die "put SHA256SUMS from the same release next to $archive"
  cp "$(dirname "$archive")/SHA256SUMS" "$incoming/SHA256SUMS"
  [[ ! -f $(dirname "$archive")/$FILES ]] || files=$(dirname "$archive")/$FILES
  digest=$(awk -v f="$ARCHIVE" '$2 == f { print $1 }' "$incoming/SHA256SUMS")
  ;;
esac

mkdir -p "$incoming/files"
if [[ -n $archive ]]; then
  # Checks each file we are about to use against the list.
  for f in "$archive" ${files:+"$files"}; do
    want=$(awk -v f="$(basename "$f")" '$2 == f { print $1 }' "$incoming/SHA256SUMS")
    [[ -n $want && $(sha256sum <"$f") == "$want  -" ]] || die "checksum of $(basename "$f") is wrong. Nothing was changed; download again"
  done
  log "checksum fine, loading the images"
  loaded=$(docker load -i "$archive")
  target=$(sed -n 's/^Loaded image: .*masterfinserv-app:\([A-Za-z0-9_.-]*\)$/\1/p' <<<"$loaded" | head -n 1)
  [[ -n $target ]] || die "the archive holds no masterfinserv-app image"
  docker image inspect "masterfinserv-seed:$target" >/dev/null 2>&1 || die "the archive holds no masterfinserv-seed:$target"
  [[ -z $files ]] || tar -xzf "$files" -C "$incoming/files" --no-same-owner
else
  cp "$state/compose-$target.yml" "$incoming/files/compose.yml"
fi

if [[ $target == "$previous" ]] && running_ok; then
  [[ -z $digest ]] || echo "$digest" >"$state/archive.sha256"
  done_ok=1
  log "already running $target, nothing changed"
  exit 0
fi

port=$(app_port)
if command -v ss >/dev/null && [[ -n $(ss -Hltn "sport = :$port") ]]; then
  [[ -f $APP_DIR/compose.yml && -n $previous && -n $(compose ps -q app) ]] ||
    die "port $port is used by another program. Set a free APP_PORT in $ENV_FILE (and re-run nginx/install.sh)"
fi

if [[ -n $previous && -f $APP_DIR/compose.yml ]]; then
  log "backing up the database before the switch"
  compose up -d --wait --wait-timeout 120 db
  "$APP_DIR/backup.sh" --db-only
  cp "$APP_DIR/compose.yml" "$state/compose.prev"
fi

[[ -f $incoming/files/compose.yml ]] || cp "$APP_DIR/compose.yml" "$incoming/files/compose.yml"
log "switching ${previous:-(nothing)} -> $target on 127.0.0.1:$port"
switched=1
cp "$incoming/files/compose.yml" "$APP_DIR/compose.yml"
env_set IMAGE_TAG "$target"
start_app || die "version $target is not healthy"
done_ok=1

# The other server files are replaced only now. `mv` leaves the running copy of this script untouched.
if [[ -n $files ]]; then
  (cd "$incoming/files" && find . -type f) | while read -r f; do
    mkdir -p "$APP_DIR/$(dirname "$f")"
    mv -f "$incoming/files/$f" "$APP_DIR/$f"
  done
fi
cp "$APP_DIR/compose.yml" "$state/compose-$target.yml"
# A new version can need a new setting. The site already runs without it; only that feature waits.
if [[ ${1:-} != --rollback ]]; then
  before=$(sha256sum <"$ENV_FILE")
  if ! "$APP_DIR/init-env.sh"; then
    log "a setting is still missing, see above. The site runs without it"
  elif [[ $before != "$(sha256sum <"$ENV_FILE")" ]]; then
    if ! { compose up -d --no-deps app && wait_healthy; }; then log "the restart with the new setting failed: docker compose logs app"; fi
  fi
fi
if [[ ${1:-} == --rollback ]]; then
  rm -f "$state/archive.sha256" # so that the next ./update.sh installs the newest again
else
  echo "$digest" >"$state/archive.sha256"
  { grep -vx "$target" "$history" || true; echo "$target"; } >"$history.new"
  mv "$history.new" "$history"
fi

# Keep the last $KEEP versions (and the running one). Only images named masterfinserv-* are ever removed.
mapfile -t keep < <(tail -n "$KEEP" "$history")
keep+=("$target")
docker image ls --format '{{.Tag}}' masterfinserv-app | while read -r tag; do
  if [[ $tag != '<none>' ]] && ! printf '%s\n' "${keep[@]}" | grep -qx "$tag"; then
    remove_images "$tag"
    rm -f "$state/compose-$tag.yml"
  fi
done
tail -n "$KEEP" "$history" >"$history.new" && mv "$history.new" "$history"

log "RUNNING $target"
