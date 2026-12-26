#!/usr/bin/env bash
# Loads the starter content and creates the first admin (ADMIN_EMAIL / ADMIN_PASSWORD in shared/.env).
# Safe to run again. Needs the source code: run current/deploy/seed.sh, or from your git copy after `pnpm install`.
set -euo pipefail
here=$(dirname "$(readlink -f "$0")")
# shellcheck source=lib.sh
source "$here/lib.sh"
guard_root
[[ -f $ENV_FILE ]] || die "$ENV_FILE not found"
use_node
load_db_url
unset PGUSER PGPASSWORD PGHOST PGPORT PGDATABASE
[[ -n $(env_get ADMIN_EMAIL) && -n $(env_get ADMIN_PASSWORD) ]] ||
  die "fill in ADMIN_EMAIL and ADMIN_PASSWORD in $ENV_FILE first, or the first visitor of /admin becomes the admin"
cd "$here/.."
[[ -d node_modules/payload ]] || die "no packages here. Run 'pnpm install' first, or use current/deploy/seed.sh"
if command -v corepack >/dev/null; then pnpm=(corepack pnpm); else pnpm=(pnpm); fi
if [[ -n ${PNPM:-} ]]; then read -ra pnpm <<<"$PNPM"; fi
# The seed refreshes the running website: talk to it directly, so it works before DNS and HTTPS are ready.
port=$(app_port)
MFS_SITE_URL="http://127.0.0.1:$port" NODE_ENV=production \
  node deploy/env-run.cjs "$ENV_FILE" "${pnpm[@]}" run seed
