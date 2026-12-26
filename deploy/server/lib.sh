# shellcheck shell=bash
# Shared by the server scripts. Source it, do not run it.
# Everything belongs to one compose project in one folder. The guards refuse to work on anything else.
set -euo pipefail

APP_DIR=$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")
readonly APP_DIR
readonly PROJECT=masterfinserv
readonly ENV_FILE=$APP_DIR/.env

log() { printf '[%s] %s\n' "$PROJECT" "$*"; }
die() {
  printf '[%s] ERROR: %s\n' "$PROJECT" "$*" >&2
  exit 1
}

[[ $(basename "$APP_DIR") == "$PROJECT" ]] || die "these scripts run only from a folder named $PROJECT, not $APP_DIR"

# Values in the calling shell would win over .env inside compose.
unset IMAGE_TAG APP_PORT POSTGRES_PASSWORD CRON_SECRET SITE_URL COMPOSE_FILE COMPOSE_PROJECT_NAME COMPOSE_PROFILES COMPOSE_ENV_FILES

compose() {
  docker compose --project-name "$PROJECT" --project-directory "$APP_DIR" -f "$APP_DIR/compose.yml" --env-file "$ENV_FILE" "$@"
}

# env_get KEY: the value from .env, without quotes. Never runs the file as shell code.
env_get() {
  local v
  v=$(sed -n "s/^$1=//p" "$ENV_FILE" | tail -n 1)
  v=${v%$'\r'}
  if [[ $v =~ ^\"(.*)\"$ || $v =~ ^\'(.*)\'$ ]]; then v=${BASH_REMATCH[1]}; fi
  printf '%s' "$v"
}

# env_set KEY VALUE: replaces one line of .env, keeping it private.
env_set() {
  local tmp
  tmp=$(mktemp "$APP_DIR/.env.XXXXXX") # mktemp makes it readable by us only
  { grep -v "^$1=" "$ENV_FILE" || true; printf '%s=%s\n' "$1" "$2"; } >"$tmp"
  mv "$tmp" "$ENV_FILE"
}

app_port() {
  local p
  p=$(env_get APP_PORT)
  p=${p:-3120}
  if [[ ! $p =~ ^[0-9]+$ ]] || ((p < 1024 || p > 65535)); then die "APP_PORT must be a number from 1024 to 65535, got $p"; fi
  printf '%s' "$p"
}

require_setup() {
  [[ -f $ENV_FILE ]] || die "$ENV_FILE not found. Run: ./init-env.sh <admin email>"
  command -v docker >/dev/null || die "docker not found"
  docker compose version >/dev/null 2>&1 || die "docker compose v2 not found"
  docker info >/dev/null 2>&1 || die "cannot talk to Docker (is $(id -un) in the docker group?)"
  local dirs
  dirs=$(docker ps -a --filter "label=com.docker.compose.project=$PROJECT" \
    --format '{{.Label "com.docker.compose.project.working_dir"}}' | sort -u | grep -vx "$APP_DIR" || true)
  [[ -z $dirs ]] || die "a compose project named $PROJECT already runs from $dirs. Not touching it"
}

# One change at a time. A script started by another one that holds the lock does not take it again.
take_lock() {
  if [[ -n ${MFS_LOCKED:-} ]]; then return; fi
  command -v flock >/dev/null || die "flock not found (package util-linux)"
  exec 9>"$APP_DIR/.lock"
  flock -w "${1:-0}" 9 || die "another update, backup or restore is running"
  export MFS_LOCKED=1
}

# Healthy: the database check passes and the home page renders. Gives up early when the app keeps restarting.
wait_healthy() {
  local end=$((SECONDS + ${HEALTH_TIMEOUT:-150})) port id restarts
  port=$(app_port)
  while ((SECONDS < end)); do
    id=$(compose ps -a -q app 2>/dev/null) || id=''
    [[ -n $id ]] || return 1
    restarts=$(docker inspect -f '{{.RestartCount}}' "$id" 2>/dev/null) || restarts=0
    ((restarts < 3)) || return 1
    if [[ $(docker inspect -f '{{.State.Running}}' "$id" 2>/dev/null) == true ]] &&
      curl -fsS --max-time 20 -o /dev/null "http://127.0.0.1:$port/api/health" 2>/dev/null &&
      curl -fsS --max-time 30 -o /dev/null "http://127.0.0.1:$port/" 2>/dev/null; then
      return 0
    fi
    sleep 2
  done
  return 1
}
