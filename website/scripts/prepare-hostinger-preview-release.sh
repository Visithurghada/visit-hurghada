#!/usr/bin/env bash
# Produce ZIP and separate Git repository contents from the already-built, clean checkout.
set -euo pipefail
umask 077
if [[ $# != 1 ]]; then
  printf 'Usage: %s NEW_OUTPUT_DIRECTORY\n' "$0" >&2
  exit 2
fi
root=$(cd "$(dirname "$0")/.." && pwd)
revision=$(git -C "$root" rev-parse HEAD)
git -C "$root" diff --quiet HEAD
mkdir "$1"
output=$(cd "$1" && pwd)
archive="visit-hurghada-preview-$revision.zip"
cd "$root"
python3 scripts/package-hostinger-preview.py "$output/$archive" --revision "$revision"
python3 scripts/check-hostinger-preview.py --artifact "$output/$archive"
mkdir "$output/git-app"
unzip -q "$output/$archive" -d "$output/git-app"
(cd "$output/git-app" && npm ci --ignore-scripts --offline --no-audit --no-fund)
printf '%s\n' "$revision" > "$output/SOURCE-COMMIT"
cd "$output"
find git-app -type f -print0 | sort -z | xargs -0 sha256sum > GIT-APP-SHA256SUMS
sha256sum "$archive" SOURCE-COMMIT GIT-APP-SHA256SUMS > SHA256SUMS
sha256sum --quiet -c SHA256SUMS
sha256sum --quiet -c GIT-APP-SHA256SUMS
