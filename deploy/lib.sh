# shellcheck shell=bash
# Shared by the deploy scripts. Source it, do not run it.
# Everything here belongs to one app. The guards refuse to work on anything else.
set -euo pipefail

readonly APP_NAME=masterfinserv
APP_ROOT=${APP_ROOT:-/var/www/masterfinserv}
ENV_FILE=$APP_ROOT/shared/.env
# Database and role name. Change only for a test run.
DB_NAME=${EXPECTED_DB_NAME:-masterfinserv}

log() { printf '[%s] %s\n' "$APP_NAME" "$*"; }
die() {
  printf '[%s] ERROR: %s\n' "$APP_NAME" "$*" >&2
  exit 1
}

guard_root() {
  [[ $APP_ROOT == /* ]] || die "APP_ROOT must be a full path: $APP_ROOT"
  [[ $(basename "$APP_ROOT") == "$APP_NAME" ]] || die "APP_ROOT must be a folder named $APP_NAME, got $APP_ROOT"
}

# env_get KEY: the value from shared/.env, without quotes. Never runs the file as shell code.
env_get() {
  local v
  [[ -f $ENV_FILE ]] || return 0
  v=$(sed -n "s/^[[:space:]]*$1=//p" "$ENV_FILE" | tail -n 1)
  v=${v%$'\r'}
  if [[ $v =~ ^\"([^\"]*)\" || $v =~ ^\'([^\']*)\' ]]; then
    v=${BASH_REMATCH[1]}
  else
    v=${v%%#*}
    v=${v%"${v##*[![:space:]]}"}
  fi
  printf '%s' "$v"
}

# Puts the Node chosen in shared/.env (NODE_BIN) first on PATH, so the other product keeps its own Node.
use_node() {
  local bin
  bin=$(env_get NODE_BIN)
  if [[ -n $bin ]]; then
    [[ -x $bin ]] || die "NODE_BIN in $ENV_FILE is not an executable: $bin"
    PATH=$(dirname "$bin"):$PATH
    export PATH
  fi
  command -v node >/dev/null || die "node not found. Install Node 24 and set NODE_BIN in $ENV_FILE"
}

app_port() {
  local p
  p=$(env_get PORT)
  p=${p:-3400}
  if [[ ! $p =~ ^[0-9]+$ ]] || ((p < 1024 || p > 65535)); then die "PORT must be a number from 1024 to 65535, got $p"; fi
  printf '%s' "$p"
}

urldecode() { printf '%b' "${1//%/\\x}"; }

# Splits DATABASE_URL into PG* variables (so the password never shows in `ps`) and checks the database name.
load_db_url() {
  local url re
  url=$(env_get DATABASE_URL)
  re='^postgres(ql)?://([^:@/]+):([^@/]*)@([^:/?]+)(:([0-9]+))?/([^?]+)'
  [[ $url =~ $re ]] || die "DATABASE_URL in $ENV_FILE must look like postgres://user:password@127.0.0.1:5432/$DB_NAME"
  PGUSER=$(urldecode "${BASH_REMATCH[2]}")
  PGPASSWORD=$(urldecode "${BASH_REMATCH[3]}")
  PGHOST=${BASH_REMATCH[4]}
  PGPORT=${BASH_REMATCH[6]:-5432}
  PGDATABASE=${BASH_REMATCH[7]}
  export PGUSER PGPASSWORD PGHOST PGPORT PGDATABASE
  [[ $PGDATABASE == "$DB_NAME" && $PGUSER == "$DB_NAME" ]] ||
    die "DATABASE_URL must use database and user '$DB_NAME', not '$PGDATABASE' / '$PGUSER'"
}
