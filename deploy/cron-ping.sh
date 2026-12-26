#!/usr/bin/env bash
# Called by cron every minute: publishes scheduled offers and articles.
set -euo pipefail
# shellcheck source=lib.sh
source "$(dirname "$(readlink -f "$0")")/lib.sh"
guard_root
secret=$(env_get CRON_SECRET)
((${#secret} >= 16)) || die "CRON_SECRET is missing or shorter than 16 characters"
port=$(app_port)
# The secret goes through stdin so that it does not show in the process list.
printf 'header = "Authorization: Bearer %s"\n' "$secret" |
  curl -fsS --max-time 55 -o /dev/null -K - "http://127.0.0.1:$port/api/cron"
