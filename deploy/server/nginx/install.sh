#!/usr/bin/env bash
# Run once with sudo: adds the masterfinserv.com site to nginx, then gets the HTTPS certificate.
# Writes only files named masterfinserv, reloads nginx only if the whole configuration passes `nginx -t`,
# and removes its own files again if it does not. Safe to run again.
set -euo pipefail
here=$(dirname "$(readlink -f "$0")")

log() { printf '[masterfinserv] %s\n' "$*"; }
die() {
  printf '[masterfinserv] ERROR: %s\n' "$*" >&2
  exit 1
}

NGINX_DIR=${NGINX_DIR:-/etc/nginx}
read -ra nginx <<<"${NGINX_BIN:-nginx}"
read -ra reload <<<"${NGINX_RELOAD:-systemctl reload nginx}"
read -ra certbot <<<"${CERTBOT_BIN:-certbot}"
site=$NGINX_DIR/sites-available/masterfinserv.com.conf
# "zz-" loads it last, so it never becomes the answer for other names or the bare IP address.
link=$NGINX_DIR/sites-enabled/zz-masterfinserv.com.conf
brotli=$NGINX_DIR/snippets/masterfinserv-brotli.conf

port=3120
if [[ -f $here/../.env ]]; then
  p=$(sed -n 's/^APP_PORT=//p' "$here/../.env" | tail -n 1)
  port=${p:-3120}
fi
[[ $port =~ ^[0-9]{4,5}$ ]] || die "APP_PORT in .env is not a port number"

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
  if grep -q masterfinserv_documents "$site"; then
    log "already installed with HTTPS, nothing changed"
    exit 0
  fi
  # A site from before the documents feature. Certbot has written into the file, so only the new parts are added.
  old=$(mktemp)
  cp -p "$site" "$old"
  template=$(sed "s/127\.0\.0\.1:3120;/127.0.0.1:$port;/" "$here/masterfinserv.com.conf")
  block=$(sed -n "/# Customers' papers/,/^    }/p" <<<"$template")
  zone=$(grep '^limit_conn_zone' <<<"$template")
  while IFS= read -r l; do
    if [[ $l == '    location / {' ]]; then printf '%s\n\n' "$block"; fi
    printf '%s\n' "$l"
  done < <(printf '%s\n' "$zone"; cat "$old") >"$site"
  if ! grep -q 'location /documents/' "$site" || ! "${nginx[@]}" -t; then
    cp -p "$old" "$site"
    die "the rules for customers' documents could not be added. The site is as it was"
  fi
  rm -f "$old"
  "${reload[@]}"
  log "added the rules for customers' documents, HTTPS stays as it is"
  exit 0
fi

backup='' had_link=0
if [[ -f $site ]]; then
  backup=$(mktemp)
  cp -p "$site" "$backup"
fi
[[ ! -L $link ]] || had_link=1
undo() {
  if [[ -n $backup ]]; then
    cp -p "$backup" "$site"
    ((had_link)) || rm -f "$link"
  else
    rm -f "$site" "$link" "$brotli"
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
sed -e "s/127\.0\.0\.1:3120;/127.0.0.1:$port;/" -e "s#/etc/nginx/snippets/#$NGINX_DIR/snippets/#" \
  "$here/masterfinserv.com.conf" >"$site"
# A server without IPv6 cannot open [::]:80.
[[ -e ${IPV6_PROC:-/proc/net/if_inet6} ]] || sed -i '/listen \[::\]/d' "$site"
ln -sfn "$site" "$link"

if ! "${nginx[@]}" -t; then
  undo
  die "nginx rejected the new site. It was removed again; nginx was not reloaded"
fi
"${reload[@]}"
log "site installed on port 80, now the certificate"

if ! "${certbot[@]}" --nginx --redirect --cert-name masterfinserv.com -d masterfinserv.com -d www.masterfinserv.com; then
  die "certbot failed (its message is above). The HTTP site stays; fix the cause and run this script again"
fi
log "HTTPS is on: https://masterfinserv.com"
