#!/usr/bin/env bash
# Builds the two images and packs them with the server files. Used by CI; never run this on the live server.
#   deploy/build-images.sh TAG OUTPUT_FOLDER
# Extra `docker build` options can be given in DOCKER_BUILD_ARGS.
set -euo pipefail
repo=$(dirname "$(dirname "$(readlink -f "$0")")")
tag=${1:?give the image tag}
out=${2:?give the output folder}
[[ $tag =~ ^[A-Za-z0-9_][A-Za-z0-9_.-]*$ ]] || { echo "bad tag: $tag" >&2; exit 1; }
read -ra extra <<<"${DOCKER_BUILD_ARGS:-}"
mkdir -p "$out"

for target in runner:app seed:seed; do
  DOCKER_BUILDKIT=1 docker build --platform linux/amd64 --provenance=false "${extra[@]}" \
    --target "${target%:*}" -t "masterfinserv-${target#*:}:$tag" "$repo"
done

# One archive: layers that the two images share are stored once. `docker load` reads zstd by itself.
docker save "masterfinserv-app:$tag" "masterfinserv-seed:$tag" | zstd -T0 -15 -q -f -o "$out/masterfinserv-images.tar.zst"
tar -C "$repo/deploy/server" -czf "$out/server-files.tar.gz" --owner=0 --group=0 .
(cd "$out" && sha256sum masterfinserv-images.tar.zst server-files.tar.gz >SHA256SUMS)

size=$(stat -c %s "$out/masterfinserv-images.tar.zst")
echo "masterfinserv-images.tar.zst: $((size / 1000000)) MB"
((size < 2000000000)) || { echo "too big for a GitHub release asset (2 GB)" >&2; exit 1; }
