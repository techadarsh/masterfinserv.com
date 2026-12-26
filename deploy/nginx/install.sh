#!/usr/bin/env bash
# Adds the masterfinserv.com site to nginx and reloads nginx only if the whole configuration tests fine.
# Writes only files named masterfinserv. Run with sudo. Safe to run again.
set -euo pipefail
here=$(dirname "$(readlink -f "$0")")
# shellcheck source=../lib.sh
source "$here/../lib.sh"
guard_root

NGINX_DIR=${NGINX_DIR:-/etc/nginx}
read -ra nginx <<<"${NGINX_BIN:-nginx}"
read -ra reload <<<"${NGINX_RELOAD:-systemctl reload nginx}"
site=$NGINX_DIR/sites-available/masterfinserv.com.conf
# "zz-" loads it last, so it never becomes the answer for other names or the bare IP address.
link=$NGINX_DIR/sites-enabled/zz-masterfinserv.com.conf
brotli=$NGINX_DIR/snippets/masterfinserv-brotli.conf
port=$(app_port)

[[ -d $NGINX_DIR/sites-available && -d $NGINX_DIR/sites-enabled ]] || die "$NGINX_DIR/sites-available not found: add the site by hand"
"${nginx[@]}" -t -q || die "nginx's configuration is already broken. Fix that first; nothing was changed"

for f in "$NGINX_DIR"/sites-enabled/* "$NGINX_DIR"/conf.d/*.conf; do
  [[ -e $f && $(basename "$f") != *masterfinserv* ]] || continue
  if sed 's/#.*//' "$f" | grep -Eq '(^|[;{[:space:]])server_name([[:space:]]+[^;[:space:]]+)*[[:space:]]+(www\.)?masterfinserv\.com([[:space:];]|$)'; then
    die "$f already serves masterfinserv.com. Not touching it: remove that entry yourself first"
  fi
done

if [[ -f $site ]] && grep -q 'managed by Certbot' "$site"; then
  grep -q "127.0.0.1:$port;" "$site" || die "$site has HTTPS set up but points to another port. Change 'proxy_pass' in it to $port, then: nginx -t && systemctl reload nginx"
  log "already installed with HTTPS, not changed"
  exit 0
fi

backup=''
if [[ -f $site ]]; then
  backup=$(mktemp)
  cp -p "$site" "$backup"
fi
undo() {
  if [[ -n $backup ]]; then
    cp -p "$backup" "$site"
  else
    rm -f "$NGINX_DIR/sites-available/masterfinserv.com.conf" "$NGINX_DIR/sites-enabled/zz-masterfinserv.com.conf" \
      "$NGINX_DIR/snippets/masterfinserv-brotli.conf"
  fi
}

mkdir -p "$NGINX_DIR/snippets"
if compgen -G "$NGINX_DIR/modules-enabled/*brotli-filter*" >/dev/null; then
  cat >"$brotli" <<'BR'
brotli on;
brotli_comp_level 5;
brotli_types text/plain text/css text/xml application/javascript application/json application/xml application/rss+xml application/manifest+json image/svg+xml;
BR
fi
sed -e "s/127\.0\.0\.1:3400;/127.0.0.1:$port;/" -e "s#/etc/nginx/snippets/#$NGINX_DIR/snippets/#" \
  "$here/masterfinserv.com.conf" >"$site"
# A server without IPv6 cannot open [::]:80.
[[ -e ${IPV6_PROC:-/proc/net/if_inet6} ]] || sed -i '/listen \[::\]/d' "$site"
ln -sfn "$site" "$link"

if ! "${nginx[@]}" -t; then
  undo
  die "nginx rejected the new site. It was removed again; nginx was not reloaded"
fi
"${reload[@]}"
log "site installed. Next: sudo certbot --nginx -d masterfinserv.com -d www.masterfinserv.com"
