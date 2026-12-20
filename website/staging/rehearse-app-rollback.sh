#!/usr/bin/env bash
# Switch between checked builds on a private loopback. Recovery verifies database state separately.
set -euo pipefail
umask 077
revision=${1:?Pass the full, previously verified rollback source SHA}
[[ "$revision" =~ ^[0-9a-f]{40}$ ]]
repo=$(git rev-parse --show-toplevel)
website="$repo/website"
git -C "$repo" cat-file -e "$revision^{commit}"
test -f "$website/dist/server/entry.mjs"
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
mkdir "$scratch/previous" "$scratch/runner"
git -C "$repo" archive "$revision" website | tar -xf - -C "$scratch/previous"
previous="$scratch/previous/website"
cmp "$previous/package-lock.json" "$website/package-lock.json"
for migration in "$previous/database/"*.sql; do
  cmp "$migration" "$website/database/$(basename "$migration")"
done
diff -u <(cd "$previous/database" && printf '%s\n' *.sql) <(cd "$website/database" && printf '%s\n' *.sql)
ln -s "$website/node_modules" "$previous/node_modules"
(cd "$previous" && SOURCE_DATE_EPOCH=$(git -C "$repo" show -s --format=%ct "$revision") npm run build:booking-server)
test -f "$previous/dist/server/entry.mjs"
cd "$scratch/runner"
ln -s "$website/dist" dist
node "$website/scripts/smoke-booking-server.mjs"
ln -sfn "$previous/dist" dist
node "$website/scripts/smoke-booking-server.mjs"
ln -sfn "$website/dist" dist
node "$website/scripts/smoke-booking-server.mjs"
printf 'Loopback application rollback passed for %s and %s against compatible migration files.\n' "$(git -C "$repo" rev-parse HEAD)" "$revision"
