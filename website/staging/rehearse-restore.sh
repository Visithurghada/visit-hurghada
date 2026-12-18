#!/usr/bin/env bash
set -euo pipefail
umask 077

source_container=${1:?Pass the isolated booking_ci MariaDB container}
[[ "$source_container" =~ ^[a-zA-Z0-9][a-zA-Z0-9_.-]*$ ]]
[[ "$(docker inspect --format '{{.Config.Image}}' "$source_container")" == mariadb:11.4 ]]
docker exec "$source_container" sh -ec '
  test "$MARIADB_DATABASE" = booking_ci &&
  test "$MARIADB_USER" = booking_ci &&
  test "$MARIADB_PASSWORD" = fixture-only-booking
'

scratch=$(mktemp -d)
restore_container="vh-restore-$(openssl rand -hex 7)"
started=$(date +%s)
cleanup() {
  docker rm -f "$restore_container" >/dev/null 2>&1 || true
  rm -rf -- "$scratch"
}
trap cleanup EXIT
dump() {
  local container=$1
  shift
  docker exec -e MYSQL_PWD=fixture-only-booking "$container" mariadb-dump -ubooking_ci \
    --single-transaction --skip-lock-tables --skip-dump-date --hex-blob "$@"
}
db() {
  local container=$1
  shift
  docker exec -i -e MYSQL_PWD=fixture-only-booking "$container" mariadb -ubooking_ci booking_ci "$@"
}
state_hash() {
  dump "$1" --no-create-info --skip-triggers --skip-extended-insert --order-by-primary booking_ci \
    booking_requests transfer_booking_decisions experience_booking_decisions booking_admin_audit \
    admin_availability_days admin_availability_departures admin_availability_audit \
    admin_product_drafts admin_product_revisions admin_pricing_heads admin_pricing_revisions \
    admin_catalog_releases admin_catalog_release_pointer admin_catalog_release_audit \
    admin_suppliers admin_supplier_assignments admin_supplier_costs admin_supplier_audit \
    booking_payment_requests booking_payment_events booking_manual_payment_rehearsals booking_manual_payments booking_manual_evidence admin_payment_policy_revisions booking_payment_terms \
    booking_manual_payment_events customer_booking_changes liveaboard_vessels liveaboard_departures \
    liveaboard_departure_cabins liveaboard_inventory_holds liveaboard_hold_cabins liveaboard_vessel_profiles \
    liveaboard_sailing_terms liveaboard_sales_state liveaboard_operations_audit liveaboard_cabins liveaboard_hold_allocations liveaboard_reservation_links liveaboard_charter_inquiries liveaboard_passenger_revisions liveaboard_sailing_amendments \
    liveaboard_booking_amendments liveaboard_booking_cancellations liveaboard_charter_rules \
    liveaboard_charter_claims liveaboard_charter_cabins liveaboard_charter_audit |
    sha256sum | cut -d ' ' -f 1
}
assert_fixture() {
  test "$(db "$1" -NBe "SELECT COUNT(*) > 0 FROM booking_manual_payment_rehearsals")" = 1
  test "$(db "$1" -NBe "SELECT COUNT(*) > 0 FROM booking_manual_payments")" = 1
  test "$(db "$1" -NBe "SELECT COUNT(*) > 0 FROM liveaboard_reservation_links WHERE confirmed_at IS NOT NULL")" = 1
  test "$(db "$1" -NBe "SELECT COUNT(*) > 0 FROM liveaboard_booking_cancellations")" = 1
  test "$(db "$1" -NBe "SELECT COUNT(*) > 0 FROM liveaboard_charter_claims WHERE confirmed_at IS NOT NULL")" = 1
  test "$(db "$1" -NBe "SELECT COUNT(*) >= 3 FROM booking_payment_terms")" = 1
  test "$(db "$1" -NBe "SELECT COUNT(*) > 0 FROM booking_manual_payment_events WHERE kind = 'correction'")" = 1
  test "$(db "$1" -NBe "SELECT COUNT(*) > 0 FROM booking_payment_requests WHERE captured_minor > 0 AND refunded_minor = captured_minor")" = 1
  test "$(db "$1" -NBe "SELECT COUNT(*) > 0 FROM customer_booking_changes WHERE reviewed_at IS NOT NULL")" = 1
  test "$(db "$1" -NBe "SELECT COUNT(*) > 0 FROM admin_availability_departures")" = 1
  test "$(db "$1" -NBe "SELECT COUNT(*) > 0 FROM admin_pricing_revisions WHERE status = 'approved'")" = 1
  test "$(db "$1" -NBe "SELECT COUNT(*) > 0 FROM booking_admin_audit")" = 1
}

assert_fixture "$source_container"
expected=$(state_hash "$source_container")
dump "$source_container" --databases booking_ci > "$scratch/booking.sql"

repo=$(git rev-parse --show-toplevel)
revision=$(git rev-parse HEAD)
git -C "$repo" archive --format=tar "$revision" website/src/data > "$scratch/catalog.tar"
mkdir "$scratch/catalog"
tar -xf "$scratch/catalog.tar" -C "$scratch/catalog"
git -C "$repo" ls-tree -rz --format='%(objecttype) %(objectname) %(path)' "$revision" website/src/data > "$scratch/catalog-tree"
files=0
while IFS=' ' read -r -d '' type expected_blob path; do
  test "$type" = blob
  test -f "$scratch/catalog/$path"
  test "$(git -C "$repo" hash-object --no-filters "$scratch/catalog/$path")" = "$expected_blob"
  files=$((files + 1))
done < "$scratch/catalog-tree"
test "$files" -gt 0

if [[ "${VH_RECOVERY_STOP_SOURCE:-0}" == 1 ]]; then
  docker stop "$source_container" >/dev/null
fi

docker run --rm --detach --network none --name "$restore_container" \
  -e MARIADB_DATABASE=booking_ci -e MARIADB_USER=booking_ci -e MARIADB_PASSWORD=fixture-only-booking \
  -e MARIADB_ROOT_PASSWORD="$(openssl rand -hex 24)" mariadb:11.4 >/dev/null
for attempt in {1..40}; do
  if docker exec "$restore_container" healthcheck.sh --connect --innodb_initialized >/dev/null 2>&1; then break; fi
  sleep 2
done
# The migration and dump restore take place on a network-disabled, empty container.
db "$restore_container" < "$scratch/booking.sql"
assert_fixture "$restore_container"
test "$(state_hash "$restore_container")" = "$expected"
for table in booking_admin_sessions customer_booking_access; do
  test "$(db "$restore_container" -NBe "SELECT COUNT(*) > 0 FROM $table")" = 1
done
db "$restore_container" -e 'DELETE FROM booking_admin_sessions; DELETE FROM customer_booking_access; DELETE FROM customer_login_limits;'
test "$(db "$restore_container" -NBe 'SELECT (SELECT COUNT(*) FROM booking_admin_sessions)+(SELECT COUNT(*) FROM customer_booking_access)+(SELECT COUNT(*) FROM customer_login_limits)')" = 0
test "$(state_hash "$restore_container")" = "$expected"
elapsed=$(( $(date +%s) - started ))
printf 'Isolated recovery passed in %ss. Verified %s archived files against Git catalog %s.\n' "$elapsed" "$files" "$revision"
printf 'Reservations, capacity, pricing, payments and audit state matched. Restored access sessions were invalidated.\n'
