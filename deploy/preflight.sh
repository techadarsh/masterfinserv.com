#!/usr/bin/env bash
# Looks at the server and reports. Changes NOTHING. Run it before the first deploy (sudo shows more).
set -euo pipefail
# shellcheck source=lib.sh
source "$(dirname "$(readlink -f "$0")")/lib.sh"
guard_root

DOMAIN=${DOMAIN:-masterfinserv.com}
problems=0
ok() { printf '  OK    %s\n' "$*"; }
warn() { printf '  WARN  %s\n' "$*"; }
bad() {
  printf '  FAIL  %s\n' "$*"
  problems=$((problems + 1))
}

echo "Node"
node_bin=$(env_get NODE_BIN)
node_bin=${node_bin:-$(command -v node || true)}
if [[ -z $node_bin ]]; then
  bad "node not found. Install Node 24 just for this app (README, step 4)"
else
  v=$("$node_bin" -v)
  v=${v#v}
  IFS=. read -r major minor patch <<<"$v"
  if { ((major == 22)) && ((minor > 23 || (minor == 23 && patch >= 5))); } ||
    { ((major == 24)) && ((minor > 22 || (minor == 22 && patch >= 3))); }; then
    ok "node $v ($node_bin)"
  else
    bad "node $v is not supported (need 22.23.5+ or 24.22.3+). Do not upgrade the system node; set NODE_BIN"
  fi
fi

echo "Memory and disk"
if [[ -r /proc/meminfo ]]; then
  avail=$(awk '/^MemAvailable/ {print int($2/1024)}' /proc/meminfo)
  swap=$(awk '/^SwapFree/ {print int($2/1024)}' /proc/meminfo)
  if ((avail + swap >= 3000)); then
    ok "free memory ${avail} MB, free swap ${swap} MB"
  else
    warn "free memory ${avail} MB + swap ${swap} MB is low for building here. Build in CI instead (README)"
  fi
fi
dir=$APP_ROOT
while [[ ! -d $dir ]]; do dir=$(dirname "$dir"); done
free=$(df -Pm "$dir" | awk 'NR==2 {print $4}')
if ((free >= 8000)); then ok "free disk ${free} MB"; else warn "free disk ${free} MB. 8000 MB or more is comfortable"; fi

echo "Ports"
port=$(app_port)
if command -v ss >/dev/null; then
  if [[ -n $(ss -Hltn "sport = :$port") ]]; then
    warn "port $port is in use. Fine if it is masterfinserv itself; otherwise set another PORT"
  else
    ok "port $port is free"
  fi
  for p in 80 443; do
    who=$(ss -Hltnp "sport = :$p" | grep -o '"[^"]*"' | sort -u | tr '\n' ' ' || true)
    if [[ -z $(ss -Hltn "sport = :$p") ]]; then who=nothing; fi
    echo "        port $p: ${who:-in use (run with sudo to see by whom)}"
  done
else
  warn "'ss' not found, ports not checked"
fi

echo "nginx"
nginx_bin=$(command -v nginx || true)
[[ -z $nginx_bin && -x /usr/sbin/nginx ]] && nginx_bin=/usr/sbin/nginx
if [[ -n $nginx_bin ]]; then
  ok "$("$nginx_bin" -v 2>&1)"
  if compgen -G '/etc/nginx/modules-enabled/*brotli*' >/dev/null; then ok "brotli module present"; else ok "no brotli module, gzip will be used"; fi
  echo "        sites on this server:"
  for f in /etc/nginx/sites-enabled/* /etc/nginx/conf.d/*.conf; do
    [[ -e $f ]] || continue
    names=$(sed -n 's/^[[:space:]]*server_name[[:space:]]\+\([^;]*\);.*/\1/p' "$f" 2>/dev/null | tr '\n' ' ' || true)
    echo "          $f -> ${names:-no server_name}"
  done
else
  bad "nginx not found. Check what serves the other product on ports 80/443 BEFORE installing anything"
fi
if command -v certbot >/dev/null; then ok "certbot present"; else warn "certbot not installed (README, step 8)"; fi

echo "PostgreSQL"
if command -v pg_lsclusters >/dev/null; then
  pg_lsclusters | sed 's/^/        /'
fi
if command -v psql >/dev/null; then
  cv=$(psql --version | grep -o '[0-9]\+' | head -n 1)
  if ((cv >= 14)); then ok "psql client version $cv"; else warn "psql client version $cv is old. 16 is what we test with"; fi
  if command -v pg_isready >/dev/null && pg_isready -q -h 127.0.0.1; then
    ok "PostgreSQL answers on 127.0.0.1:5432"
    if [[ $(id -u) == 0 ]] && id postgres >/dev/null 2>&1; then
      echo "        server version: $(cd / && runuser -u postgres -- psql -Atqc 'show server_version' 2>/dev/null || echo unknown)"
    fi
  else
    warn "no PostgreSQL answering on 127.0.0.1:5432. If it uses another port, change DATABASE_URL"
  fi
else
  bad "PostgreSQL not found (README, step 3)"
fi

echo "DNS"
mine=" $(hostname -I 2>/dev/null || true) "
for name in "$DOMAIN" "www.$DOMAIN"; do
  ips=$(getent ahostsv4 "$name" | awk '{print $1}' | sort -u | tr '\n' ' ' || true)
  if [[ -z $ips ]]; then
    bad "$name does not resolve. Add the DNS records (README, step 1)"
    continue
  fi
  wrong=0
  for ip in $ips; do [[ $mine == *" $ip "* ]] || wrong=1; done
  if ((wrong == 0)); then ok "$name -> $ips(this server)"; else bad "$name -> $ips, but this server has:$mine"; fi
  v6=$(getent ahostsv6 "$name" | awk '$1 !~ /^::ffff:/ {print $1}' | sort -u | tr '\n' ' ' || true)
  [[ -z $v6 ]] || warn "$name also has IPv6 $v6: it must be this server, or delete the AAAA record"
done

echo "pm2 (apps of other products are listed only, never touched)"
if command -v pm2 >/dev/null; then
  ok "pm2 present"
  # Asking pm2 for a list starts a daemon when none runs, so only ask when one already does.
  pid_file=${PM2_HOME:-$HOME/.pm2}/pm2.pid
  if [[ -f $pid_file ]] && kill -0 "$(cat "$pid_file")" 2>/dev/null; then
    # shellcheck disable=SC2016
    pm2 jlist | "${node_bin:-node}" -e '
      const s = require("fs").readFileSync(0, "utf8")
      const at = s.indexOf("[{")
      for (const p of JSON.parse(at < 0 ? "[]" : s.slice(at))) console.log(`          ${p.name}: ${p.pm2_env.status}`)'
  else
    echo "        no pm2 daemon for user $(id -un)"
  fi
else
  bad "pm2 not found: sudo npm install -g pm2"
fi
echo "        pm2 daemons running on this server:"
# shellcheck disable=SC2009
ps -eo user,args | grep '[G]od Daemon' | sed 's/^/          /' || echo "          none seen"

echo
if ((problems)); then
  log "$problems problem(s) to fix before deploying"
  exit 1
fi
log "preflight passed"
