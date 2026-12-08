# Production architecture and operator runbook

## Release layout

Build the static storefront and the Astro Node booking server from the same reviewed Git commit, using the Node version pinned in CI. Keep static files and the sitemap together. The edge serves the static build by default. Allowlist only approved dynamic routes to the Node service. Keep the administration surface behind a separate private ingress and the MariaDB service on a private network. Keep the existing legal, booking, customer access and payment gates disabled until their approvals and production implementations are recorded. The Codespaces configuration and synthetic payment adapter are for isolated rehearsal.

Record the Git commit, build and image checksums, catalog release ID and Git manifest, schema migration set, publication gates, edge routes and DNS snapshot in the release record. Link the matching backup and prior releasable build. Before switching versions, check that price selection, effective dates and capacity constraints agree between the browser build and booking server. Send protected responses through an uncached path and verify that static assets, canonical host and URL behavior match the same release.

## Hosting options and budget assumptions

These are indicative monthly EUR budget ranges for a low-traffic initial service, excluding tax and commercial payment or email fees. They are planning estimates, independent of any provider quote. Confirm regional data processing, support, retention, storage and transfer prices before procurement.

| Layout | Starting resources and recurring cost | Operational trade-off |
| --- | --- | --- |
| One EU VM with static edge caching and MariaDB on a private interface | 2 vCPU, 4 GB RAM and 50–80 GB SSD, with encrypted backups stored off-host. Budget €20–55/month. | One host is a single point of failure. Operators own database and OS patching, monitoring and restore. |
| Static host or CDN, one small app service, managed MariaDB | App 1–2 vCPU and 1–2 GB RAM. MariaDB starts at 2 vCPU, 4 GB RAM and 30–50 GB SSD. Budget €65–180/month for hosting, basic monitoring and backups. | Confirm managed MariaDB support, compatible major version, private networking, restore access and point-in-time recovery. |
| Static CDN, two app instances, managed high-availability MariaDB | Two small app instances, redundant ingress and database failover, with redundant backups. Budget €160–400+/month. | Rehearse ingress failover and rate limits across both instances. Managed high availability does not replace tested restores. |

Size from measured peak requests, memory across a deploy, image bandwidth, database IOPS, retention and restore duration. Revisit estimates when publishing additional inventory or enabling payments. Confirm recurring costs and operators before creating infrastructure.

## HTTPS, identity and secrets

Terminate HTTPS at the approved edge and enforce the canonical hostname there. Restrict upstream network access to the authorized edge. Remove client-supplied forwarding metadata and set one authoritative client identifier from the trusted peer chain. Define exactly which hops may set that identifier. App instances must reject or ignore the identity header from other peers. Verify origin, forwarded host, cookies and caching through the deployed edge using synthetic accounts before enabling customer access. The private staging proxy strips forwarding headers and accounts login requests by its observed shared peer. It does not establish a production client identity.

Retain the shared MariaDB login budget and independently configure edge protection. With a trusted ingress, rehearse per-client limits, a shared limit across replicas, address normalization, ordinary shared-network traffic, and database failure behavior. Keep the portal disabled until approved customer identity verification and contact delivery are in place.

Store database credentials, admin account configuration, TLS keys and any future payment credentials in a managed secret store. Use separate credentials for runtime, migrations and backup jobs. Constrain runtime grants to needed tables and operations. Record ownership, rotation and emergency revocation. Keep credentials, raw access codes, session cookies, customer notes and payment payloads out of traces, screenshots, logs and archived releases.

## Monitor, back up and restore

- Monitor edge errors, app status and latency, MariaDB connectivity and saturation, disk space, rate-limit and auth failures, certificate expiry, backup age and restoration success. Alerts go to named operators. Synthetic probes exercise both storefront languages and private service health. Keep labels and logs free of customer and credential data.
- Propose a nightly encrypted MariaDB backup and a verified pre-change backup before schema, catalog or release changes. Confirm the business RPO against that schedule. If nightly backups are insufficient, require supported point-in-time recovery with protected binary-log retention. Record storage region, off-host copy, retention, integrity checks, key recovery and access review in the [recovery decision register](commercial-acceptance.md#recovery-decisions).
- Restore to a new private instance and follow the [backup and recovery runbook](recovery-rehearsal.md). Compare committed bookings, allocated capacity, catalog hashes, prices, payment totals and audit counts, then invalidate restored access grants and sessions. Verify the app privately before routing traffic. The synthetic timing is an engineering measurement. Production RTO depends on data size, restore method and operations coverage.

## Cutover and rollback

1. Confirm written owner, legal and production approval, verified staging, authorized 35-entry legacy decisions, a provider decision if payments are in scope, and operational staffing. Capture the WordPress DNS, certificate and origin configuration, current public sitemap, redirects, and last WordPress database and media backup. Budget time for certificates and DNS caches.
2. Before the approved cutover window, verify the candidate artifact against the [migration matrix](wordpress-migration-matrix.csv), run the integrated regression tests, privately rehearse the edge and restore, and record stop conditions. Lower DNS TTL only within an authorized change window if required. Retain the prior WordPress environment and valid HTTPS for rollback.
3. During an authorized switch, establish one writer for new reservations, verify that the expected DNS records and edge destinations agree, then check both languages, booking gates, known legacy routes, sitemaps and certificates. Monitor for missing routes and payment or reservation inconsistency. DNS caches can continue serving both origins during convergence.
4. On rollback, close write gates, reconcile reservations accepted after the change, and preserve the Astro database, catalog and audit records. Use the prior Astro build if its catalog and schema are compatible. Otherwise restore its matching backup to a separate private database and reconcile later records before reopening. To roll back the website, restore the recorded WordPress DNS and edge route values, verify its certificate and sitemap, and keep both environments available until DNS converges. Avoid restoring an older WordPress database over newer records without an approved reconciliation plan.
