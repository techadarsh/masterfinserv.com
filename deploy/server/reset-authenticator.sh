#!/usr/bin/env bash
# For an admin who lost the phone with the authenticator app AND the recovery codes, when no other admin can help.
# Takes the old app away and prints a set-up code that works once, for 48 hours.
#   ./reset-authenticator.sh you@example.com
set -euo pipefail
# shellcheck source=lib.sh
source "$(dirname "$(readlink -f "$0")")/lib.sh"
require_setup
[[ ${1:-} == *@* ]] || die "give the login email: ./reset-authenticator.sh you@example.com"
compose run --rm --no-deps -T --entrypoint node_modules/.bin/payload seed run src/scripts/reset-authenticator.ts -- "$1" </dev/null
