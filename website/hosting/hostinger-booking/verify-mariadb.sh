#!/usr/bin/env bash
# Synthetic CI schemas only. Never run this script against staging or production.
set -euo pipefail

container_id=$1
package_dir=$2
migration_files=$(node -p "require('./database/migration-order.json').files.join('\n')")
root_sql=(docker exec -i -e MYSQL_PWD=fixture-root-only "$container_id" mariadb -uroot)
gateway=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.Gateway}}{{end}}' "$container_id")
[[ "$gateway" =~ ^[0-9]+(\.[0-9]+){3}$ ]]
ln -s "$PWD/node_modules" "$package_dir/node_modules"

for suffix in '' 2; do
  export BOOKING_DB_HOST=127.0.0.1
  export BOOKING_DB_NAME="vhbookingstage${suffix}"
  export BOOKING_DB_USER="vhbookingapp${suffix}"
  export BOOKING_DB_PASSWORD="synthetic-booking-account-${suffix}-fixture"
  "${root_sql[@]}" <<SQL
CREATE DATABASE \`$BOOKING_DB_NAME\`;
CREATE USER '$BOOKING_DB_USER'@'$gateway' IDENTIFIED BY '$BOOKING_DB_PASSWORD';
GRANT SELECT, INSERT, UPDATE, DELETE ON \`$BOOKING_DB_NAME\`.* TO '$BOOKING_DB_USER'@'$gateway';
SQL
  while IFS= read -r migration; do
    "${root_sql[@]}" "$BOOKING_DB_NAME" < "database/$migration"
  done <<< "$migration_files"

  node hosting/hostinger-booking/verify.cjs "$package_dir"
done
