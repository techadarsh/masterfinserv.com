#!/usr/bin/env bash
# Creates this app's own PostgreSQL role and database, using DATABASE_URL from shared/.env.
# Run with sudo. Safe to run again. It never changes an existing role, database or any other database.
set -euo pipefail
# shellcheck source=lib.sh
source "$(dirname "$(readlink -f "$0")")/lib.sh"
guard_root
[[ -f $ENV_FILE ]] || die "$ENV_FILE not found. Run init-env.sh first"
[[ $DB_NAME =~ ^[a-z_][a-z0-9_]*$ ]] || die "bad database name: $DB_NAME"
load_db_url
[[ $PGHOST == 127.0.0.1 || $PGHOST == localhost ]] || die "this script only sets up a database on this server, not $PGHOST"
[[ -n $PGPASSWORD ]] || die "DATABASE_URL has no password"
password=$PGPASSWORD port=$PGPORT
unset PGUSER PGPASSWORD PGHOST PGPORT PGDATABASE

# ADMIN_PSQL lets a test point at another cluster.
if [[ -n ${ADMIN_PSQL:-} ]]; then
  read -ra admin <<<"$ADMIN_PSQL"
else
  [[ $(id -u) == 0 ]] || die "run with sudo"
  admin=(runuser -u postgres -- psql -p "$port")
fi
query() { (cd / && "${admin[@]}" -d postgres -X -v ON_ERROR_STOP=1 -Atq); }

role=$(query <<<"select rolsuper or rolcreatedb or rolcreaterole from pg_roles where rolname = '$DB_NAME'")
if [[ -z $role ]]; then
  query <<<"create role \"$DB_NAME\" login password '${password//\'/\'\'}'"
  log "role $DB_NAME created"
else
  [[ $role == f ]] || die "a role named $DB_NAME already exists with extra powers. Not touching it"
  log "role $DB_NAME already exists, not changed"
fi

others=$(query <<<"select count(*) from pg_database d join pg_roles r on r.oid = d.datdba where r.rolname = '$DB_NAME' and d.datname <> '$DB_NAME'")
[[ $others == 0 ]] || die "role $DB_NAME owns other databases. Not touching it"

owner=$(query <<<"select pg_get_userbyid(datdba) from pg_database where datname = '$DB_NAME'")
if [[ -z $owner ]]; then
  query <<<"create database \"$DB_NAME\" owner \"$DB_NAME\" encoding 'UTF8' template template0"
  query <<<"revoke all on database \"$DB_NAME\" from public"
  log "database $DB_NAME created"
else
  [[ $owner == "$DB_NAME" ]] || die "database $DB_NAME exists but belongs to '$owner'. Not touching it"
  log "database $DB_NAME already exists, not changed"
fi

PGPASSWORD=$password psql -h 127.0.0.1 -p "$port" -U "$DB_NAME" -d "$DB_NAME" -X -Atqc 'select 1' >/dev/null ||
  die "cannot sign in as $DB_NAME. The password in DATABASE_URL differs from the one the role already has"
log "database ready"
