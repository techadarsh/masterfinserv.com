#!/usr/bin/env bash
# Deploys this app into $APP_ROOT and restarts ONLY the pm2 app "masterfinserv".
#   deploy.sh                      build the code in this folder here, then switch to it
#   deploy.sh --artifact FILE.tgz  use a build made by CI (no building on this server)
#   deploy.sh --rollback           go back to the release before the current one
# Layout: releases/r<time>/  current -> releases/r<time>  shared/{.env,media}  backups/
set -euo pipefail
here=$(dirname "$(readlink -f "$0")")
# shellcheck source=lib.sh
source "$here/lib.sh"
guard_root

BUILD_MEMORY_MB=${BUILD_MEMORY_MB:-2048}
HEALTH_TIMEOUT=${HEALTH_TIMEOUT:-90}
KEEP=5

mode=source artifact=''
case ${1:-} in
'') ;;
--artifact)
  mode=artifact
  artifact=$(readlink -f "${2:?give the .tgz file}")
  [[ -f $artifact ]] || die "no such file: $artifact"
  ;;
--rollback) mode=rollback ;;
*) die "unknown option: $1" ;;
esac

[[ -f $ENV_FILE ]] || die "$ENV_FILE not found. Run init-env.sh first"
[[ -w $APP_ROOT ]] || die "$APP_ROOT is not writable by $(id -un)"
use_node
command -v pm2 >/dev/null || die "pm2 not found"
command -v curl >/dev/null || die "curl not found"
PORT=$(app_port)
load_db_url
media=$(env_get MEDIA_DIR)
[[ -z $media || $media == "$APP_ROOT"/shared/* ]] || die "MEDIA_DIR must be inside $APP_ROOT/shared (or empty), or releases would lose uploads"
secret=$(env_get PAYLOAD_SECRET)
((${#secret} >= 32)) || die "PAYLOAD_SECRET needs 32 or more characters"
export APP_ROOT
MFS_NODE=$(node -p process.execPath)
export MFS_NODE
# Nothing from the calling shell may reach the app or the build.
unset PGUSER PGPASSWORD PGHOST PGPORT PGDATABASE DATABASE_URL PAYLOAD_SECRET NODE_ENV

mkdir -p "$APP_ROOT/releases" "$APP_ROOT/shared/media" "$APP_ROOT/backups"
exec 9>"$APP_ROOT/.deploy.lock"
flock -n 9 || die "another deploy is running"

# Facts about pm2: "<number of other apps> <our pid, -1 if absent> <our cwd>". Fails if pm2 cannot be read.
pm2_info() {
  local json
  json=$(pm2 jlist 9>&-) || return 1
  # shellcheck disable=SC2016
  node -e '
    const s = require("fs").readFileSync(0, "utf8")
    const at = s.indexOf("[{")
    if (at < 0 && !s.includes("[]")) process.exit(1)
    const list = JSON.parse(at < 0 ? "[]" : s.slice(at))
    const app = list.find((p) => p.name === "masterfinserv")
    const others = list.filter((p) => p.name !== "masterfinserv").length
    console.log(`${others} ${app ? app.pid || 0 : -1} ${app ? app.pm2_env.pm_cwd : "-"}`)
  ' <<<"$json"
}

listener_pids() { ss -Hltnp "sport = :$PORT" 2>/dev/null | grep -o 'pid=[0-9]\+' | cut -d= -f2 || true; }

# Stop before doing any work if the name or the port belongs to someone else.
check_ownership() {
  local info pid cwd
  info=$(pm2_info) || die "cannot read the pm2 app list"
  read -r _ pid cwd <<<"$info"
  if [[ $pid != -1 && $cwd != "$APP_ROOT" ]]; then
    die "a pm2 app named $APP_NAME already runs from $cwd, not $APP_ROOT. Not touching it"
  fi
  command -v ss >/dev/null || die "'ss' not found (package iproute2)"
  if [[ -n $(ss -Hltn "sport = :$PORT") ]]; then
    if ((pid <= 0)) || ! listener_pids | grep -qx "$pid"; then
      die "port $PORT is used by another program. Set a free PORT in $ENV_FILE (and re-run nginx/install.sh)"
    fi
  fi
}

# Healthy means: our own pm2 process holds the port, the database check passes and the home page renders.
healthy() {
  local end=$((SECONDS + HEALTH_TIMEOUT)) pid
  while ((SECONDS < end)); do
    pid=$(pm2_info | awk '{print $2}') || pid=0
    if ((${pid:-0} > 0)) && listener_pids | grep -qx "$pid" &&
      curl -fsS --max-time 20 -o /dev/null "http://127.0.0.1:$PORT/api/health" 2>/dev/null &&
      curl -fsS --max-time 30 -o /dev/null "http://127.0.0.1:$PORT/" 2>/dev/null; then
      return 0
    fi
    sleep 2
  done
  return 1
}

switch_to() {
  ln -sfn "releases/$1" "$APP_ROOT/current.new"
  mv -Tf "$APP_ROOT/current.new" "$APP_ROOT/current"
}

# Deletes one release folder. The name must be r + 14 digits.
remove_release() {
  [[ $1 =~ ^r([0-9]{14})$ ]] || die "refusing to delete an unexpected name: $1"
  rm -rf -- "$APP_ROOT/releases/r${BASH_REMATCH[1]}"
}

# 9>&- : a pm2 daemon started here must not inherit (and keep) the deploy lock.
restart_app() {
  pm2 startOrReload "$APP_ROOT/current/deploy/ecosystem.config.cjs" --only "$APP_NAME" --update-env 9>&-
}

# `pm2 save` rewrites the whole list of this pm2 daemon, so only do it when the daemon is ours alone.
save_pm2() {
  if [[ $(pm2_info | awk '{print $1}') == 0 ]]; then
    pm2 save 9>&- >/dev/null
  else
    log "NOTE: this pm2 also runs other apps, so 'pm2 save' was not run. Check 'pm2 ls', then run 'pm2 save' yourself."
  fi
}

current_release() {
  if [[ -L $APP_ROOT/current ]]; then basename "$(readlink "$APP_ROOT/current")"; fi
}

# Releases that passed the health check, oldest first.
good_releases() {
  local d
  for d in "$APP_ROOT"/releases/r*/; do
    if [[ -f $d/.ok ]]; then basename "$d"; fi
  done
}

check_ownership
previous=$(current_release)

if [[ $mode == rollback ]]; then
  [[ -n $previous ]] || die "nothing is deployed"
  target=$(good_releases | awk -v c="$previous" '$0 < c' | tail -n 1)
  [[ -n $target ]] || die "there is no older release to go back to"
  log "rolling back $previous -> $target (the database is not changed)"
  switch_to "$target"
  restart_app || true
  if healthy; then
    save_pm2
    log "rolled back to $target"
    exit 0
  fi
  switch_to "$previous"
  restart_app || true
  die "release $target is not healthy, went back to $previous"
fi

release=r$(date -u +%Y%m%d%H%M%S)
dir=$APP_ROOT/releases/$release
[[ ! -e $dir ]] || die "$dir already exists, wait a second"
switched=0 done_ok=0

cleanup() {
  local code=$?
  trap - EXIT
  if ((!done_ok)); then
    if ((switched)); then
      log "the new release failed: rolling back"
      pm2 logs "$APP_NAME" --lines 30 --nostream 9>&- 2>/dev/null || true
      if [[ -n $previous ]]; then
        switch_to "$previous"
        restart_app || true
        if healthy; then log "ROLLED BACK to $previous, the site is up"; else log "rolled back to $previous but it is NOT healthy: pm2 logs $APP_NAME"; fi
      else
        pm2 delete "$APP_NAME" 9>&- >/dev/null || true
        rm -f "$APP_ROOT/current"
        log "first deploy failed: app removed from pm2"
      fi
    fi
    if [[ $(current_release) != "$release" && -d $dir ]]; then remove_release "$release"; fi
    log "DEPLOY FAILED"
  fi
  exit "$code"
}
trap cleanup EXIT
trap 'exit 130' INT TERM HUP

mkdir -p "$dir"
if [[ $mode == artifact ]]; then
  log "unpacking $artifact"
  tar -xzf "$artifact" -C "$dir" --no-same-owner
else
  src=$(dirname "$here")
  [[ -f $src/package.json ]] || die "no package.json in $src"
  log "copying the code to $dir"
  tar -C "$src" --exclude=./node_modules --exclude=./.next --exclude=./.git --exclude=./.env --exclude='./.env.*' \
    --exclude=./media --exclude=./backups --exclude=./test-results -cf - . | tar -xf - -C "$dir" --no-same-owner
  if [[ -n ${PNPM:-} ]]; then
    read -ra pnpm <<<"$PNPM"
  elif command -v corepack >/dev/null; then
    pnpm=(corepack pnpm)
  else
    pnpm=(pnpm)
  fi
  export COREPACK_ENABLE_DOWNLOAD_PROMPT=0 NEXT_TELEMETRY_DISABLED=1
  # Low priority, so the other product on this server stays fast.
  gentle=(nice -n 15)
  if command -v ionice >/dev/null; then gentle+=(ionice -c 3); fi
  log "installing packages"
  (cd "$dir" && "${gentle[@]}" "${pnpm[@]}" install --frozen-lockfile 9>&-)
  log "building (memory limit ${BUILD_MEMORY_MB} MB per process, takes a few minutes)"
  (cd "$dir" &&
    NODE_OPTIONS="--no-deprecation --max-old-space-size=$BUILD_MEMORY_MB" \
      "${gentle[@]}" node node_modules/next/dist/bin/next build 9>&-)
  (cd "$dir" && node scripts/standalone-assets.mjs)
fi
[[ -f $dir/.next/standalone/server.js && -f $dir/deploy/ecosystem.config.cjs ]] || die "the release is incomplete"

log "backing up the database before any change"
"$here/backup.sh" --db-only

if [[ $mode == source ]]; then
  log "running database migrations"
  (cd "$dir" && NODE_ENV=production node deploy/env-run.cjs "$ENV_FILE" "${pnpm[@]}" run migrate </dev/null 9>&-)
else
  log "the app runs its database migrations by itself when it starts"
fi

log "switching to $release on 127.0.0.1:$PORT"
switch_to "$release"
switched=1
restart_app
healthy || die "health check failed after ${HEALTH_TIMEOUT}s"
touch "$dir/.ok"
done_ok=1
save_pm2

# Keep the newest $KEEP good releases (and always the current one). Anything that never passed goes.
mapfile -t all < <(good_releases)
for ((i = 0; i < ${#all[@]} - KEEP; i++)); do
  if [[ ${all[i]} != "$release" ]]; then remove_release "${all[i]}"; fi
done
for d in "$APP_ROOT"/releases/r*/; do
  if [[ ! -f $d/.ok ]]; then remove_release "$(basename "$d")"; fi
done

log "DEPLOYED $release"
