# MariaDB and Git catalog recovery

The isolated recovery exercise runs after the commercial browser rehearsal. It takes a MariaDB 11.4 transaction-consistent dump, archives the authoritative Git catalog at the checked-out revision, and restores MariaDB into a fresh container with networking disabled. It compares deterministic SQL data hashes for reservations, decisions, capacity, pricing, supplier assignments, catalog history, payments, refunds, customer requests and administrative audit. It then deletes restored admin sessions and customer access grants and checks that the same commercial records still match. The catalog release file extracted from the archive is checked against Git byte for byte.

## Rehearse on synthetic data

From `website/`, run the existing `npm run check:booking-admin` against the dedicated local `booking_ci` MariaDB 11.4 container. It prepares the fixtures through the real booking, inventory, customer, document and payment workflows. Run `./staging/rehearse-restore.sh <fixture-container>` immediately afterward. The script checks the container image and synthetic fixture identity before it reads records. It creates private temporary files, verifies the result, and removes its temporary files and restored container. On a constrained workstation, set `VH_RECOVERY_STOP_SOURCE=1` to stop the disposable test source after the backup is complete. A source started with `--rm` will then be removed by Docker.

A local run completed in 22 seconds with byte-identical catalog data, matching operational records, and zero active restored sessions. This measurement is for synthetic data on this runner. The same check is part of the MariaDB CI job.

## Restore an authorized private environment

1. Confirm the incident scope, assigned operator and approved storage. Put the source and recovery environment in maintenance mode so application writes and mail jobs stop.
2. Pin the application commit, Node version and MariaDB major version. Record Git and migration revisions, UTC backup time, database identity and backup checksums. Take a consistent logical database dump with a dedicated database account and archive the Git catalog from that same approved commit. Keep database and provider credentials in the approved secret store, separate from the archived application. Store backup files encrypted with restricted access and a retention schedule.
3. Provision a fresh private MariaDB instance. Restore the trusted database dump before running any later migrations. Validate schema compatibility, foreign keys, and booking, payment and capacity invariants. Compare the archived catalog with the Git release selected for the database, then rebuild the booking server and site from that same commit.
4. Invalidate restored admin and customer sessions and customer access codes. Re-establish operator access with the approved credential procedure. Confirm the booking server health and test reconciliation, access checks and checkout from a private ingress. Keep live integrations gated until the designated owner approves reopening.
5. For application rollback, retain the prior build and catalog commit. Use a schema-compatible prior build or a fresh restore of its matching database backup. Migration scripts are additive in the rehearsal. Reversing a future destructive migration requires a rehearsed restore and authorization.

The rehearsal exercises logical database recovery and Git archive integrity. Production storage, backup scheduling, key ownership, retention and recovery targets require separate operational approval.
