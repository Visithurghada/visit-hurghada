#!/usr/bin/env bash
# Run in a fresh checkout with locked npm dependencies. Outputs stay outside the repository.
set -euo pipefail
umask 077
if [[ $# != 2 ]]; then
  printf 'Usage: %s FULL_SOURCE_SHA NEW_PRIVATE_OUTPUT_DIRECTORY\n' "$0" >&2
  exit 2
fi
root=$(cd "$(dirname "$0")/.." && pwd)
repo=$(git -C "$root" rev-parse --show-toplevel)
revision=$1
[[ "$revision" =~ ^[0-9a-f]{40}$ ]]
test "$(git -C "$root" rev-parse HEAD)" = "$revision"
test -z "$(git -C "$root" status --porcelain --untracked-files=normal)"
output=$(realpath -m "$2")
if [[ "$output" == "$repo" || "$output" == "$repo/"* ]]; then
  printf 'Place the owner package outside the Git checkout.\n' >&2
  exit 2
fi
mkdir "$output"
cd "$root"
test ! -e dist
test ! -e dist-phase-a
for environment in .env .env.local .env.production .env.production.local; do
  if [[ -e "$environment" || -L "$environment" ]]; then
    printf 'Remove local environment overrides from the candidate checkout (%s).\n' "$environment" >&2
    exit 2
  fi
done
export SOURCE_DATE_EPOCH=$(git log -1 --format=%ct)
export ASTRO_TELEMETRY_DISABLED=1
export CI=true
unset BOOKING_ADMIN_ORIGIN BOOKING_CUSTOMER_ORIGIN VH_PRIVATE_STAGING PUBLIC_VH_EDITORIAL_REVIEW
unset VH_BOOKING_SERVER PUBLIC_VH_BOOKING_SERVER
mkdir "$output/builds"
npm run build
mv dist "$output/builds/storefront"
npm run build:editorial-review
mv dist "$output/builds/editorial-review"
npm run build:booking-server
npm run check:booking-server
mv dist "$output/builds/booking-server"
npm run build:phase-a
npm run check:phase-a
mv dist-phase-a "$output/builds/phase-a"
args=(--revision "$revision" --build-root "$output/builds" --manifest "$output/candidate.json")
python3 scripts/private-candidate-manifest.py "${args[@]}"
python3 scripts/private-candidate-manifest.py "${args[@]}" --verify
printf 'Private build and checksums prepared. Attach verified CI evidence before distributing the owner package.\n'
