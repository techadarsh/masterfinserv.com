#!/usr/bin/env bash
# Installs a build exactly as the server would, in a throwaway folder, checks it, and removes it again.
#   deploy/smoke.sh OUTPUT_FOLDER_OF_build-images.sh
# Refuses to run where a masterfinserv project or its volumes already exist.
set -euo pipefail
out=$(readlink -f "${1:?give the folder with the build}")
port=${SMOKE_PORT:-3120}

fail() { echo "SMOKE FAILED: $*" >&2; exit 1; }
[[ -z $(docker ps -aq --filter label=com.docker.compose.project=masterfinserv) ]] || fail "a masterfinserv project already exists here"
if docker volume inspect masterfinserv_db >/dev/null 2>&1 || docker volume inspect masterfinserv_media >/dev/null 2>&1 ||
  docker volume inspect masterfinserv_documents >/dev/null 2>&1; then
  fail "masterfinserv volumes already exist here"
fi

work=$(mktemp -d)
dir=$work/masterfinserv
mkdir "$dir"
tar -xzf "$out/server-files.tar.gz" -C "$dir"
cleanup() {
  local code=$?
  if ((code)); then (cd "$dir" && docker compose logs --tail 60) || true; fi
  (cd "$dir" && docker compose --profile tools down -v --remove-orphans) >/dev/null 2>&1 || true
  rm -rf -- "$work"
  exit "$code"
}
trap cleanup EXIT

MFS_PORT=$port "$dir/init-env.sh" smoke@example.com
"$dir/update.sh" "$out/masterfinserv-images.tar.zst"
base=http://127.0.0.1:$port

[[ $(curl -s -o /dev/null -w '%{http_code}' "$base/api/health") == 200 ]] || fail "health is not 200"
(cd "$dir" && docker compose run --rm seed)
curl -fsS "$base/api/health" | grep -q '"documents":"ok"' || fail "the document feature is not on"
(cd "$dir" && docker compose exec -T app sh -c 'touch /app/private-documents/x && rm /app/private-documents/x') || fail "the documents folder is not writable"

page=$work/home.html
curl -fsS "$base/" -o "$page"
grep -q 'Master FinServe' "$page" || fail "the home page does not contain the brand"
mapfile -t logos < <(grep -oE '/api/media/file/[^"?& )\\]+\.webp' "$page" | sort -u)
((${#logos[@]} >= 5)) || fail "the home page shows only ${#logos[@]} lender logos"
for logo in "${logos[@]}"; do
  [[ $(curl -s -o /dev/null -w '%{http_code} %{content_type}' "$base$logo") == '200 image/webp' ]] || fail "logo does not load: $logo"
done

code=$(curl -s -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' \
  -d '{"email":"x@example.com","password":"not-a-real-password","name":"x"}' "$base/api/users/first-register")
[[ $code == 403 ]] || fail "first-register answered $code, not 403"

echo "SMOKE PASSED: health 200, seed, brand, ${#logos[@]} logos, first-register refused"
