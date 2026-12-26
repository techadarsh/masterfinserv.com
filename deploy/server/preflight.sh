#!/usr/bin/env bash
# Looks at the server and reports. Changes NOTHING. Run it before the first install, without sudo.
set -euo pipefail
# shellcheck source=lib.sh
source "$(dirname "$(readlink -f "$0")")/lib.sh"

DOMAIN=${DOMAIN:-masterfinserv.com}
problems=0
ok() { printf '  OK    %s\n' "$*"; }
warn() { printf '  WARN  %s\n' "$*"; }
bad() {
  printf '  FAIL  %s\n' "$*"
  problems=$((problems + 1))
}
port=3120
[[ ! -f $ENV_FILE ]] || port=$(app_port)

echo "Docker"
if command -v docker >/dev/null && docker info >/dev/null 2>&1; then
  ok "docker $(docker version --format '{{.Server.Version}}')"
  if docker compose version >/dev/null 2>&1; then ok "compose $(docker compose version --short)"; else bad "docker compose v2 not found"; fi
else
  bad "cannot talk to Docker (is $(id -un) in the docker group?)"
fi
for tool in curl openssl flock sha256sum tar gzip; do
  command -v "$tool" >/dev/null || bad "$tool not found"
done

echo "Memory and disk"
avail=$(awk '/^MemAvailable/ {print int($2/1024)}' /proc/meminfo)
if ((avail >= 2500)); then ok "free memory ${avail} MB"; else warn "free memory ${avail} MB is low: the site needs about 2000 MB"; fi
free=$(df -Pm "$APP_DIR" | awk 'NR==2 {print $4}')
if ((free >= 8000)); then ok "free disk ${free} MB"; else warn "free disk ${free} MB. 8000 MB or more is comfortable"; fi

echo "Port"
if ! command -v ss >/dev/null; then
  warn "'ss' not found, port not checked"
elif [[ -z $(ss -Hltn "sport = :$port") ]]; then
  ok "port $port is free"
else
  warn "port $port is in use. Fine if it is masterfinserv itself; otherwise set another APP_PORT"
fi

echo "nginx and certbot"
if command -v nginx >/dev/null || [[ -x /usr/sbin/nginx ]]; then ok "nginx present"; else bad "nginx not found"; fi
if command -v certbot >/dev/null; then ok "certbot present"; else bad "certbot not found"; fi

echo "DNS"
mine=" $(hostname -I 2>/dev/null || true) "
for name in "$DOMAIN" "www.$DOMAIN"; do
  ips=$(getent ahostsv4 "$name" | awk '{print $1}' | sort -u | tr '\n' ' ' || true)
  if [[ -z $ips ]]; then
    bad "$name does not resolve"
    continue
  fi
  wrong=0
  for ip in $ips; do [[ $mine == *" $ip "* ]] || wrong=1; done
  if ((wrong == 0)); then ok "$name -> $ips(this server)"; else bad "$name -> $ips, but this server has:$mine"; fi
  v6=$(getent ahostsv6 "$name" | awk '$1 !~ /^::ffff:/ {print $1}' | sort -u | tr '\n' ' ' || true)
  [[ -z $v6 ]] || warn "$name also has IPv6 $v6: it must be this server, or delete the AAAA record"
done

echo
if ((problems)); then
  log "$problems problem(s) to fix before installing"
  exit 1
fi
log "preflight passed"
