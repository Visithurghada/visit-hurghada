# Visit Hurghada migration roadmap

Updated 2026-12-08. See [migration evidence](wordpress-astro-migration.md) for architectural decisions, feature history and cutover checks.

## Owner scope decision — 2026-12-21

Liveaboard reservations will use a separate booking system. The Visit Hurghada booking release covers activities, excursions and private transfers only. Keep the existing Liveaboard informational/inquiry content, SEO identities, source and isolated synthetic regression coverage; do not activate or extend Liveaboard operational booking on this hosting target. Once a separate application and its customer-facing URL are approved, promotion may link to it. Do not invent a URL or share customer databases, credentials, sessions or payment ledgers. The separate project needs its own release, supplier and security acceptance.

Ordinary checkout and server booking intake reject the registered Liveaboard identity and any tour explicitly tagged with its booking module, regardless of accidentally enabled rates or availability. Hostinger already forces the private Liveaboard feature flag off. Historical notes below describe preserved development, not new launch requirements. Continue supplier and pricing verification, bilingual documents, customer portal and notification review, hosted protection and restore before requesting exact-revision public authorization.

## Private commercial readiness dashboard

Administrators can open `/admin/commercial/` on a booking application with supplier management enabled. Review the known activities, excursions and directional transfer routes by category or ID, or filter to evidence gaps. Liveaboard remains excluded. The read-only dashboard shows base retail rates and price revision source status (Git release rates separately), active supplier defaults and dated assignments with their latest recorded costs, configured unblocked/manual/blocked departure slots and current payment policies. Product overrides precede supplier defaults; ambiguous defaults and dated precedence require individual review. Dated evidence covers the next 30 Egyptian calendar days excluding today. Transfers remain manually verified and never inherit experience capacity. It intentionally does not calculate remaining capacity, validate a quote or attest commercial readiness; known gaps are a prioritization aid and approvals, publication, legal and production hosting gates remain separate. Supplier costs and policy data require administrator authorization; customer data and staff notes are not queried. Evidence references are classified in SQL without returning their text. The isolated payment-rehearsal environment always retains a commercial evidence gap for every product; marked synthetic suppliers, costs, policies and current inventory audit sources also retain this gap outside that profile. These are conservative warnings, not verification of real-world supplier evidence. Oversized assignment queries fail closed and ask the operator to narrow the filter.

## Hosted synthetic calendar rehearsal

The isolated Hostinger payment rehearsal profile exposes private availability administration. Only the pre-seeded shared Parasailing (11809) and Luxor (3072) days with revision-one `synthetic-commercial-fixture` provenance and a `REHEARSAL-COMMERCIAL-` source may be edited. The transaction locks the existing day, rejects new dates/departures, disallows return-date changes and requires a `REHEARSAL-` reference on every change. The ordinary hosted staging profile does not expose inventory management. The calendar labels simulation capacity, including manual verification and blocked days; real operational inventory and public booking intake remain disabled. The previous synthetic payment fixtures are unchanged. Package acceptance exercises guarded edits, stale-revision rejection and block/unblock/manual/capacity changes against a disposable MariaDB fixture; hosted owner review is separate.

## Hosted synthetic commercial booking rehearsal

The 21 December 2026 owner walkthrough verified capacity 6→4, date blocking 4→0, reopening 0→4 and the four-entry audit trail on the private Parasailing date. The next revision extends the dedicated payment rehearsal only: three two-person Parasailing requests, one two-person Luxor request and one airport–Sahl Hasheesh transfer. Run the offline fixture generator with the exact dedicated database name and an already-seeded date; inspect SQL, back up the target, and import only there after CI acceptance. It creates no inventory, suppliers or policy revisions; a repeat import does not duplicate reservations. Approvals for experiences in this profile require existing synthetic provenance and authoritative capacity, never create a new day, and retain transactional allocation checks. Only matching scenario keys, synthetic guests, EUR, dates and itineraries are admitted; Liveaboard and public intake remain disabled. Synthetic payment policies require a REHEARSAL- reference. The MariaDB package workflow exercises repeat seeding, concurrent last-capacity approval, partial/full balances, duplicate evidence, refunds and bilingual watermarked documents. Hosted execution and exact-revision acceptance are still required.

## Post-rollback customer documents — 2026-12-28

The owner-provided hosted walkthrough at PR #63 revision `7e69ab8` demonstrated eight retained synthetic bookings, full/percentage/fixed payments, refund and outstanding balance, staff approval evidence, an authenticated English customer view, and six bilingual A4 PDFs. The private release evidence is recorded in [issue #45](https://github.com/Visithurghada/visit-hurghada/issues/45#issuecomment-8159513357). German portal screens and individual transaction download behavior were not independently exercised in that hosted walkthrough.

Customer PDF deadlines and ledger timestamps now display Egypt local time (Africa/Cairo, including seasonal clock changes) with explicit local labels; stored instants, staff audit UTC, agreed terms and calculations are unchanged. Travel wall times are still not reinterpreted. The complete flexible payment receipt is labeled as history, while event-specific receipts name the exact transaction in their heading and filename, distinguish the current booking-wide summary from the selected event, and reject empty, duplicate or unmatched transaction selectors. Session access, simulation markings, authorization, no-cache and document gates are preserved. No schema change or commercial data is required.

Owner-approved airport meeting instructions, emergency contact details, real supplier rates, availability and cancellation/payment rules remain prerequisites for commercial use. No new hosting deployment, production release, real payments, fiscal invoicing, or Liveaboard activation is authorized.

## Ordinary customer request work queue — 2027-01-01

The protected Bookings dashboard provides reviewer/administrator access to open modification and cancellation requests (all or by kind), ordered by oldest matching request, with existing reference/product/status filters and pagination. It joins request metadata only, never customer names, notes or payment evidence. Separate Liveaboard snapshots and registered/tagged Liveaboard identities are excluded. The detail page shows the request time, review operator and time, and prioritizes open requests over the bounded reviewed history. Stale, duplicate or wrong-booking reviews return 409 and do not overwrite the original reviewer or timestamp. Customers see that reviewed requests still need a separately communicated outcome. This adds no schema change and reuses the already protected customer portal/booking-admin gates.

Acknowledgement is not execution: no approved booking, fare, inventory, supplier assignment, ledger or payment is changed by a review. Actual cancellation/amendment execution needs a separate audited confirmation workflow, supplier/guest agreement and approved settlement policies. No live data or production release is authorized. Tests cover filter validation/parameter binding, privacy, permissions, stale/wrong-booking reviews, and queue removal after acknowledgement in the isolated integration suite.

## Commercial amount entry

Staff retail price revisions and confidential supplier cost forms use major currency amounts (e.g. EUR 123.45) with dot or comma decimals. Supplier costs respect the selected ISO currency precision (e.g. JPY whole units, KWD three decimals). Amounts are converted exactly at the HTTP boundary; legacy minor-unit and mixed/duplicate money fields are rejected, and legitimate zero amounts and existing storage limits are preserved. Internal minor-unit parsers, approved commercial import schemas, ledger and database tables are unchanged. Existing cost-role access, revision checks, evidence and pricing approval/promotion rules still apply. Reload old staff pages before submitting. No new supplier values or tariffs are approved by this work.

## Implemented

- Astro serves the existing international routing and SEO architecture. The approved English and German Transfers and Contact pages have public routes. Other content and redirects use independent gates. Hosting-level HTTP redirects remain a cutover task.
- Transfer checkout has Hurghada Airport and intercity pickup areas, exact pickup and drop-off details, per-leg Egypt times and airport flight details, one-way and return pricing, and two vehicle capacities. The approved catalog holds 30 directional fares per vehicle and includes Cairo city. Cairo Airport needs approved pickup and drop-off routes, operating rules and directional tariffs before it can enter the catalog.
- The booking server recalculates transfer quotes and validates guest details and legal acceptance. Storage commits a pending-approval request and operator notification together. The reference confirms receipt for manual review. Payment preferences are cash on the trip day or an operator-issued link after approval.
- Checkout requires explicit route, trip, vehicle, passenger, luggage and currency choices. Destinations follow the pickup area, and passenger and luggage choices follow vehicle capacity.
- The shared quote engine validates both pickup times against the Africa/Cairo timezone and compares resolved instants. Checkout explains skipped and repeated local times in English and German. Guests choose an unambiguous time because the form has no offset selector.

## Experience category editorial review

The protected editorial build includes six category previews at `/dev/content/{en,de}/category-{activities,tours,diving}/`. Both review indexes link to them. Each page uses the registry image and experience membership, existing translated summaries and card pricing, and links to the existing protected detail pages for inclusions and practical information.

Serve the editorial build behind the existing access protection. Review paths use `noindex, nofollow` and omit canonical and alternate metadata. The review language link points to the matching protected category. Production discovery and redirects remain controlled by the published category and experience registries. The regression checks current WordPress routes and localized experience paths from the repository inventory, and exercises reciprocal category canonicals, alternates and sitemap entries using synthetic approvals.

Next, complete editorial and business approval for each locale and match the registered WordPress URLs against the final hosting redirect rules before the authorized cutover.

## Open work and dependencies

1. Review [PR #6](https://github.com/Visithurghada/visit-hurghada/pull/6) for the recorded legal publication approval and review the [private booking staging comparison](https://github.com/Visithurghada/visit-hurghada/compare/main...feature/private-booking-staging) for its recorded synthetic notification and schedule checks. Reconcile staging changes individually before promotion.
2. Confirm the Luxor and Cairo guide and ticket rates and charging basis if those extras will be offered.
3. Confirm the transfer availability and operator approval workflow and independently verify approved effective dates and legal fingerprints before enabling requests. Exercise the protected booking server with an isolated database and synthetic customer details. Verify the customer reference, operator review, and notification handling.
4. Review the localized editorial drafts and experience catalog. Confirm production redirect rules against legacy URLs, reciprocal alternates, sitemap and rollback before any authorized cutover.

## Verification

- Integrated main baseline `d4a8813` includes the validated operator attestation and protected EN/DE category reviews. The combined TypeScript, browser, regression, editorial and booking builds and MariaDB integration passed in [Astro CI](https://github.com/Visithurghada/visit-hurghada/actions/runs/47930548062).

- Main integration `6b170fb` includes the explicit checkout selections, Egypt pickup-time validation and the SEO import fix. The integration passed the complete local suite (10,044 tests), EN/DE Chromium coverage, static and booking builds, and [Astro CI and MariaDB](https://github.com/Visithurghada/visit-hurghada/actions/runs/47925872485).

- Main baseline `5ba2124` passed [Astro CI](https://github.com/Visithurghada/visit-hurghada/actions/runs/47884189077) including MariaDB integration.
- Local regression passed on main (10,042 tests) and this milestone (10,044 tests), with full test registration. Each static build generated 24 HTML pages and excluded development routes. Both booking-server builds passed the smoke check for public routes and gated requests.
- Transfer pickup time coverage lives in `test:private-transfers`, `test:transfer-checkout` (EN/DE Chromium), and `test:booking-request` (intake before storage).
- The SEO test fixtures use same-line JSON import attributes, which Node and TypeScript both parse. The Astro CI workflow runs the repository TypeScript check before regression tests.

## Private operator review

Apply `database/transfer-booking-decisions.sql` after `database/booking-requests.sql` on an isolated booking database. Existing requests are pending until an operator records a decision. The separate migration preserves existing requests and notification state.

From `website/` on the private operator machine, use `npm run booking:review-transfer -- status <reference>` to check a transfer request. After confirming the vehicle can cover the party and every requested leg, run `npm run booking:review-transfer -- approve <reference> --availability-confirmed`. The decision stores the operator’s availability attestation in the same transaction. Use `decline <reference>` to record a decline. Approval requires the itinerary to remain valid and its approved EUR total to match the saved quote. Changed or expired quotes need manual reassessment. Repeated decisions return the recorded result. Conflicting decisions require separate operator handling.

The command returns English or German customer copy for manual delivery using the contact on the existing operator notification. Operators send customer messages and any authorized payment links manually. Restrict command and database access to authorized operators. Customer-facing tracking, automated confirmation delivery and decision reversal remain separate work. Verify the legal and business gates independently before enabling intake.

Verification passed locally for the complete 10,044-test regression suite, EN/DE transfer browser flow, strict TypeScript check, 24-page static build, booking-server smoke check and MariaDB review integration. The isolated integration uses synthetic contact details and covers concurrent approvals, conflicting decisions, expired and changed quotes, and the localized customer messages.

## Next editorial and SEO milestones

- Activities, Tours and Diving have category membership and draft EN/DE registry entries. Extend the protected editorial review to those category pages using the existing memberships and localized experience drafts. Check the planned and legacy links per locale.
- Hotels and Guide have EN/DE articles in protected review. Finish editorial and factual review before enabling their category routes.
- Review the 16 experience identities in both languages before enabling any publication or redirect gate. Check the redirect matrix for each approved locale, including the canonical, reciprocal alternates and sitemap. Hosting-level redirects remain a cutover task.

## Experience detail and booking review

The shared EN/DE experience detail template now links to the sections each product actually renders, including the booking panel. Protected editorial builds include same-language related experiences with protected links. The editorial index links to the regular homepage and transfer calculator for review. The calculator uses the brand’s primary action color and explicit focus and disabled control styles.

Transfers and experiences continue through the shared request transport, legal validation, request store and operator notification, with product-specific quotation rules. The browser transport now coalesces identical requests in flight and keeps the same idempotency key when a guest retries an earlier selection in the same page session. Both checkout flows now use the same localized receipt with the reference, availability review and payment timing. Customer data stays in page memory. Review the remaining product-specific commercial details in the existing source catalog, including availability, child prices, pickup terms and extras where unverified. Experience-specific operator decisions and confirmation copy still need verified product rules before activation. Public submission and publication remain governed by the existing approvals.

Owner review still needs approved liveaboard photography and departure-specific rates and inclusions for Red Sea Diving Liveaboard Safaris. The experience remains inquiry-only.

## Private booking administration

Baseline `50412f0` integrates PR #15. Its final push and pull-request validation and MariaDB jobs passed before merge.

The booking-server build includes `/admin/bookings/`. Use it on a private HTTPS instance. Apply `database/booking-requests.sql`, `database/transfer-booking-decisions.sql`, then `database/booking-admin.sql`. Existing transfer decisions remain visible, including CLI decisions made before operator audit records were available.

Set `BOOKING_ADMIN_ENABLED=1`, `BOOKING_ADMIN_ORIGIN` to the exact HTTPS origin, and `BOOKING_ADMIN_ACCOUNTS` as a server secret. The account JSON is an array of objects with `id`, `role` (`viewer` or `reviewer`), `salt` (hex, at least 16 randomly generated bytes) and `passwordHash` (hex, 64-byte Node scrypt output using the decoded salt and default parameters). Generate unique, long random passwords and salts per operator. Supply only salts and derived hashes to the app. Account removal or credential rotation invalidates active sessions on the next request. The admin origin defaults to an exact-match policy; when using a non-localhost hostname supply the same origin at build time for Astro's origin allowlist. On direct TLS, use the Node adapter's `SERVER_CERT_PATH` and `SERVER_KEY_PATH`. If a trusted proxy terminates TLS, configure it to replace forwarded headers and block direct access to the application port. The login limiter is per instance.

The overview supports booking-reference prefix, product and status filters, with paginated results on the product-management branch. Guest contact details appear only on authenticated detail pages. Reviewers attest actual vehicle or supplier availability, then approve or decline. Experience approvals reprice the stored booking against its current departure, product configuration and currency terms. Unpriced, expired or changed quotes remain pending for manual review. A transaction records one terminal decision and its operator and UTC timestamp. The status history shows receipt and decision, and the localized customer message is available for manual delivery. Public checkout and legal gates are independent of operator access.

The authentication, booking queries, decision service and audit storage are separate modules. Future catalog, availability, suppliers, customers, content and publication modules should use the same authorization layer and define their own role checks and audit events. Payment administration and additional staff permission management remain pending. Hotels and Liveaboards remain subject to separate availability and commercial approval, including the outstanding Liveaboard images, departure rates and inclusions above.

## Private product drafts

Main baseline `0ab7de0` integrates PR #16 after push and pull-request validation and the isolated MariaDB and HTTPS browser checks passed. The disabled dashboard returns 404 in the booking-server smoke test.

Apply `database/product-drafts.sql` after the booking-admin schema on the private instance. The shared admin layout provides permission-aware navigation and breadcrumbs. Booking lists show status totals and paginate results. The product list supports localized title or ID search, category and status filters, and pagination. A `catalog-editor` can edit and preview products without access to booking records. An `administrator` can use both modules. Viewer and reviewer booking permissions remain in force.

The Git catalog and SEO registry remain authoritative for customer pages, canonical paths, bookable IDs, pricing and availability. A product revision is a private database overlay keyed by the existing product ID, or by a separate generated `draft-` identity for a new product. The adapter seeds existing products from their localized source copy. A save atomically increments the revision and stores an immutable snapshot with the authenticated operator and UTC timestamp. A stale revision cannot overwrite a newer one. Existing product images come from that product's catalog associations. New product photos require approved asset registration before association.

The editor covers English/German copy, category, duration, highlights, itinerary, inclusions, exclusions, participant requirements and pickup notes. Moving a revision to review requires explicit confirmation. Both language previews stay under authenticated admin routes. Before introducing promotion, define a reviewed Git export with source-version comparison, content/schema validation and the existing publication approvals. No automatic synchronization feeds these private revisions into checkout, pricing, canonicals or redirects.

Upcoming independent milestones include audited, effective-dated pricing drafts in integer minor units, authoritative capacity and cutoff rules, and the isolated end-to-end operational preview. Manual supplier availability remains a booking decision. Existing Liveaboard photography, departure-specific rates and inclusions remain owner dependencies.

## Private pricing revisions

Main baseline `3a35a55` integrates PR #17 after both GitHub validation runs, including the isolated MariaDB and HTTPS browser checks, passed. Product drafts retain their stable catalog identities and private revision history.

Apply `database/pricing-revisions.sql` on the private booking-admin database. The searchable `/admin/pricing/` catalog is derived from existing experience rates, group-size tiers, confirmed extras and directional vehicle tariffs. It shows the original pricing basis and participant minimums. Seasonal proposals use an inclusive travel-date range, and a departure-specific proposal can select a time configured for that rate. Amounts are explicitly in integer EUR cents. Unpriced entries stay absent, including departure-specific Liveaboard rates.

A `pricing-editor` can save drafts and read their history. An `administrator` can also approve a compared draft. Each operation appends an immutable revision with the operator and UTC timestamp. A row lock and expected revision protect concurrent writes. Approval rejects a changed catalog fingerprint and copies the reviewed amount and date scope from the stored draft. It creates a private approval record for controlled catalog review.

Checkout and reservation revalidation still read the existing Git catalog. Pricing revisions never rewrite stored quotes or automatically affect new quotes. The operational browser test checks both properties with synthetic experience and transfer proposals. A controlled promotion must check overlapping date scopes and define precedence before adopting a revision.

Next milestones are policy-backed availability and capacity allocation, reviewed promotion and rollback of approved catalog revisions, and private supplier assignments. The complete operational preview depends on those modules. Liveaboard photography, departure-specific rates and inclusions still require approved business material.

## Private availability and calendar

Main advanced to `ba2aa9d` with PR #18. The [post-merge Astro CI and MariaDB jobs](https://github.com/Visithurghada/visit-hurghada/actions/runs/47943422195) passed at that revision.

Apply `database/availability.sql` after the existing booking and admin migrations. Run the existing private booking server over its configured operator HTTPS origin and set `BOOKING_INVENTORY_ENABLED=1` on every booking-server instance using that database. Keep the setting unset until the migration is in place. Availability does not activate booking intake or publication.

At `/admin/availability/`, use the month, week and day views to review requests for Activities, Tours, Diving and private transfer legs. An `availability-editor` can edit inventory without accessing customer records. A reviewer can read the calendar and decide bookings. Administrators can do both. On the day view, select an experience and booking mode to block a date, record a manual departure or enter supplier-confirmed capacity for an existing scheduled departure. Record the source or reason with each edit. A confirmed return date can be recorded for multi-day planning. Transfers retain manual vehicle and driver verification for each leg.

An authoritative value is total guest capacity for that product, booking mode, date and departure. Every guest counts as one place, and the minimum applies to each booking party. If modes or products share the same supplier capacity, keep them on manual verification until a shared pool can be confirmed and modeled. Capacity editing and approvals lock the same product-mode-day inside the transaction, and committed approvals consume capacity from the corresponding slot. Historical bookings retain their quotations and decisions. A block stops new approvals, and neither a calendar entry nor a valid quote replaces the operator's supplier attestation. Diving and other participant rules continue to be checked by the existing checkout validation. Customer communications and payments remain manual.

Follow-up milestones include controlled publication and private rollback, supplier profiles and assignments, and an isolated operational demonstration. The optional `database/liveaboard-inventory.sql` foundation represents vessels, dated itineraries, capacity, cabin categories and expiring provisional hold records for individuals, groups, half charters and full charters. It contains no commercial records. A future hold service must serialize overlapping vessel and cabin allocations, enforce charter exclusivity and translate verified supplier evidence into inventory before ever exposing a reservation flow. Liveaboard photography, departure-specific rates and inclusions still require approved sources.

Local verification passed for 10,047 regression tests, the TypeScript check, the 24-page static build, the editorial-review build, the booking-server smoke check and MariaDB 11.4 storage and administration integration. HTTPS Chromium tests exercised calendar layouts at 360, 768 and 1280 pixels, outbound and return transfer legs, role and CSRF enforcement, stale edits, blocked dates, departure cutoffs and minimums. Two simultaneous approvals for the final two places produced one approval and one conflict. A later capacity reduction below the confirmed party was rejected.

## Private catalog release rehearsal

Apply `database/catalog-releases.sql` after the product and pricing revision migrations on an isolated booking-admin database. Set `BOOKING_CATALOG_RELEASES_ENABLED=1` on the private operator server. Only administrators can open `/admin/catalog-releases/`. An operator selects immutable product revisions ready for review and approved rate revisions from the existing tooling. The artifact records both locales, rate scope in integer EUR cents, and a fingerprint of the Git product, availability and checkout baseline. Overlapping rates for the same key and applicable departure cannot enter one release.

The operator records editorial review and commercial approval, sets the earliest activation time in UTC, then explicitly activates the candidate once due. A single transactional pointer controls the active private version. Activating a later version supersedes the earlier one, and restoring an earlier version swaps the same pointer with an audit event. A candidate prepared against a superseded pointer requires a fresh review. The active preview pairs bilingual copy with the same version's server-side quotation, rejects stale quotation links, and offers a downloadable JSON review artifact. Price scopes follow the selected travel date and departure. The private quote still uses the source schedule, participant, pickup and pricing rules.

This rehearsal needs a separate reviewed Git materialization step before it can feed a release build. Resolve the file transforms for native/new identities, SEO publication records and effective-dated pricing at build/runtime together. Ship the static artifact and booking server with the same catalog fingerprint when public promotion is explicitly authorized. Keep production pages, redirects, booking intake, payments and historical quotations controlled by their existing gates. Supplier profiles, live inventory assignment, and the full synthetic booking demonstration are separate milestones.

The isolated MariaDB and HTTPS Chromium checks exercised rejected draft products and rates, overlapping scopes, early activation, stale and competing activations, bilingual preview prices, artifact download, rollback, and unchanged stored quotations. The private preview fit at 360, 768 and 1280 pixels.

## Private supplier management

Apply `database/suppliers.sql` after the product and availability schemas and enable `BOOKING_SUPPLIERS_ENABLED=1` only on the private operator server. A supplier editor can search profiles by company name and status and maintain contacts, availability verification procedures, operational notes, and assignments. A dated assignment must refer to an existing inventory departure. Product assignments can refer to an existing catalog experience, an approved transfer direction or a persisted private product draft. An inactive supplier cannot receive new assignments or costs. Removing an assignment keeps its previous records available for audit.

Only administrators can read or record approved supplier costs. Every cost stores its currency, amount in integer minor units, charging basis and approval reference in a separate table. Cost changes have no effect on customer fares or booking quotations. Profiles, assignments and cost writes use one supplier revision and an operator audit transaction. The operational notes and costs are private. Integrated tests use synthetic supplier and customer records.

The reviewed Git release importer remains a separate milestone. Supplier assignments can point at inventory departures, and operators still verify supplier availability before approving a request. Liveaboard photography, departure-specific rates, inclusions and charter allocation rules remain dependencies.

MariaDB and HTTPS Chromium verified the supplier login and permissions, stale concurrent assignments, product and departure validation, separate confidential cost access, audit history, and 360, 768 and 1280 pixel layouts. The booking-server smoke check verified the disabled supplier route.

## Isolated operational booking rehearsal

The authenticated active catalog preview can create a synthetic experience request when `BOOKING_PRIVATE_REHEARSAL_ENABLED=1` is set alongside the private catalog release gate and the database is the loopback `booking_ci` sandbox. Build and run the booking server over its private operator HTTPS origin. Apply the existing booking/admin, product, pricing, availability, catalog release and supplier migrations. The rehearsal reuses the real booking intake and records which release priced the request. This scope uses fixture customer records and cloned legal fixtures. Synthetic requests are excluded from the notification job.

Run `npm run check:booking-admin` with the isolated MariaDB service and installed Chromium to replay the tested operator workflow. The test edits bilingual product copy, approves synthetic pricing, schedules and activates the release, downloads the release artifact, configures a departure with supplier-verified capacity, assigns a supplier, and simulates a guest request. Concurrent duplicate submissions produce one booking reference. The normal operator review checks the active release price, supplier attestation and authoritative capacity. The localized confirmation is inspected in the dashboard. Rollback leaves confirmed bookings intact and sends pending requests from a superseded release back for review.

The local TypeScript, server smoke, MariaDB and HTTPS Chromium checks passed. The same run exercised release and supplier permissions, duplicate submission, last-place capacity, quote revalidation, German confirmation, costs and audit records. Production catalog materialization is pending. The private release preview and rehearsal do not change WordPress, production SEO, legal gates or customer payment handling.

## Integrated operator baseline and Git release preparation

PRs #19, #20, #21 and #22 merged in dependency order at `13660df`, `94bafdf`, `ed651fa` and `7a31230`. The [final main CI run](https://github.com/Visithurghada/visit-hurghada/actions/runs/47949009451) passed the regression, TypeScript, builds and isolated MariaDB and Chromium jobs.

From the authenticated active release preview, download a fresh review export from a server built from the target Git baseline. On a feature branch in `website/`, run `node scripts/promote-catalog-release.mjs /path/to/export.json`. The importer checks the export checksum, parent release, source fingerprints, existing bilingual product IDs and approved rate identities. It rejects conflicting effective scopes and writes one deterministic catalog module by atomic rename. The checksum detects corruption and establishes provenance for review. Git review of the trusted operator export remains the approval boundary. An export generated before this importer was introduced requires a new release review on the matching build.

Review the generated module in a standalone Git PR. Checkout in the browser, intake on the booking server and operator repricing share the effective-date rules, with separate travel dates for return transfer fares. Scoped experience prices require the travel date before comparison. The importer carries forward earlier product and price overrides, and exact matching price scopes can be revised. It preserves publication status, URL and SEO registries, original product IDs and stored booking quotations. Changes to product identity, duration, imagery, pickup, and price scopes that overlap previous releases require separate review. Roll back by reverting the manifest commit and rebuilding the website and booking server together from the same Git revision. The base manifest contains no promoted data.

For owner staging, keep the editorial-review build and booking-server build in separate output directories and put both behind the same private HTTPS access proxy. Route `/dev/` to the editorial build, preserve asset paths from both builds, and forward `/admin/` and other application routes to the booking server. Keep the upstream on a private interface, replace forwarded origin headers at the proxy, and set the exact public HTTPS operator origin at build and runtime. Use a separate MariaDB instance, apply the migrations in order, and inject synthetic staging accounts through server secrets. Verify unauthorized requests are denied, login sets the secure session cookie, assets return successfully, and the dashboard reads the isolated database. Verify both language versions of checkout and category/experience previews before distributing a link.

The Cloud port accepted a local TCP connection but returned no HTTP response, while the configured external gateway returned HTTP 401 to an unauthenticated probe. The loopback HTTPS browser harness provides verified application, cookie and database coverage. The Cloud forwarding path and owner authentication still require verification before an owner link is usable. Production catalog publication and booking activation remain gated.

## WordPress inventory after catalog integration

PR #23 merged at `7f8bbef`. The [post-merge checks](https://github.com/Visithurghada/visit-hurghada/actions/runs/48018222666) passed. The [WordPress audit](wordpress-audit.md) and [URL matrix](wordpress-migration-matrix.csv) compare the 62 observed public sitemap URLs with both Astro builds. The editorial build now includes five legal documents in both languages for owner and legal review. Unmapped product identities and legacy utility workflows still need a disposition before cutover.

## Customer booking portal

The booking server exposes English and German accountless booking management only on isolated staging and CI, with `BOOKING_CUSTOMER_PORTAL_ENABLED=1` and an exact HTTPS `BOOKING_CUSTOMER_ORIGIN`. The two localized paths are absent from static builds and return 404 outside the sandbox. Private staging applies `database/customer-portal.sql` after booking storage.

An authenticated reviewer rehearses verifying a synthetic contact and handing off a one-time code. Production verification and delivery require approval. The portal requires both the reference and the code. Codes are hashed at rest, expire after 24 hours and redeem atomically for a 30-minute secure cookie session bound to the booking. Reissuing or revoking a code invalidates any existing session. Every protected view is private and uncached. Same-origin checks, CSRF, shared MariaDB redemption limits and bounded forms apply.

Authorized customers can view stored reservation details and approved amounts, download the confirmed snapshot in English or German, and submit one open request of each kind. Reviewers can acknowledge modification or cancellation requests in the dashboard. Review acknowledgement leaves the underlying booking decision and inventory intact. The portal currently refers customers to the team for payment status. Payment integration, branded document bundles and production identity procedures remain separate.

## Integrated audit and staging baseline

PRs #24 and #25 merged at `8c93374` and `aa7f7e0`. The [legacy URL register](legacy-url-decisions.csv) records a treatment and next decision for every previously unmapped source URL. The draft destination directory and fitness guide use verified source records, and stay under the existing bilingual review gates. See [audit scope](legacy-url-decisions.md) for missing evidence and disposition rules.

## Synthetic payment reconciliation

The payment ledger stores one full-amount request against a confirmed booking snapshot, with an explicit UTC deadline and currency in integer EUR minor units. No approved deposit schedule is present. Requests and event simulation live in the private administrator dashboard. The independent event intake verifies an HMAC over the raw body before validating the request, currency, amount and provider transaction. It serializes requests per booking and records applied or ignored events once. An original event ID can be replayed idempotently. Reusing an ID with different content or attempting to refund more than captured is rejected.

The synthetic adapter is enabled only on the isolated CI or private staging database with a configured secret. No payment gateway or notification service is contacted. Refunds record the money returned without opening a fresh collection request. The rehearsal covers failed, successful, duplicate, delayed, invalid and refunded events, after catalog activation, supplier assignment, reservation approval and capacity allocation. Partial commercial collection requires approved business rules before implementation.

## Branded booking documents

Authenticated customer sessions can download bilingual confirmation and voucher PDFs for approved reservations. A pending synthetic payment request and a captured synthetic receipt are available only in the appropriate state. The documents use stored guest, itinerary, participant and price data, the existing company contact and brand, and a visible simulation label when applicable. Where inclusions or a localized title are absent from the durable booking payload, the document uses the experience ID and omits the unverified fields. Session authorization, no-store responses and manual delivery remain the boundary.

The integrated Chromium and MariaDB rehearsal calls the PDF endpoints for the same approved experience used in the active catalog, inventory and payment workflow. It extracts PDF text to verify both languages, the stored total, travel date and reference. The rehearsal submits a modification from that customer's authorized session and checks the operator acknowledgement.

## Integrated commercial rehearsal and recovery

PRs #26–28 merged at `2c4b21e`, `e01b1d1` and `6cd3b93`. The [main Astro run](https://github.com/Visithurghada/visit-hurghada/actions/runs/48102597705) and [private staging dispatch](https://github.com/Visithurghada/visit-hurghada/actions/runs/48102597225) passed.

The full synthetic rehearsal now hands its database to the [restore check](recovery-rehearsal.md). It verifies restored payment, booking, audit and inventory records, compares the Git catalog and invalidates restored access. See the [launch register](launch-readiness.md) for owner, legal, commercial and infrastructure dependencies.

## Commercial pre-launch acceptance

PRs #29–31 merged in dependency order at `54c8364`, `e6751f6` and `75e6414`. The [integrated Astro run](https://github.com/Visithurghada/visit-hurghada/actions/runs/48108968952) and [private staging run](https://github.com/Visithurghada/visit-hurghada/actions/runs/48108972420) track the merged baseline.

The [commercial acceptance procedures](commercial-acceptance.md) describe the isolated code handoff, provider event contract and operational recovery decisions. The booking-admin rehearsal validates the MariaDB login budget across separate pools, reviews both modification and cancellation, and checks long documents across pages in both languages. The private screenshot script records viewport, broken images, page overflow and local navigation timing, and exports bilingual synthetic booking documents. Owner review and private Codespaces verification remain pending.

PR #32 integrated at `4df19e3`. The [final acceptance register](final-acceptance.md) records the verified fixes and outstanding SEO and owner decisions. The [production operations runbook](production-operations.md) covers hosting, trusted proxy boundaries, monitoring, recovery, release consistency, cutover and rollback. It authorizes no live operations.

## Legacy trip parity and private release candidate

PR #33 merged at `b0a231a`. The [integrated Astro suite](https://github.com/Visithurghada/visit-hurghada/actions/runs/48114190118) and [private staging suite](https://github.com/Visithurghada/visit-hurghada/actions/runs/48114193402) cover the merged SEO baseline. The [legacy trip register](legacy-trip-decisions.csv) ties 15 WordPress exports to tracked bilingual Astro routes without activating canonicals, redirects, indexing or publication on those routes. The [release candidate guide](release-candidate.md) records the private owner workflow and unresolved decisions.

## Protected editorial release review

PR #38 merged at `6b45d6e` after PR #37 at `9b34229`. [Editorial release readiness](editorial-release-readiness.md) records the expanded bilingual private content, exact owner review routes and evidence, commercial and image dependencies, and hosting options. The six Phase A pages remain unchanged by the editorial milestone.

## Hostinger Business owner preview

The owner confirmed the Business subscription and approved the existing Phase A informational copy. The [Hostinger Business runbook](hostinger-business-preview.md) links the authenticated Node package, local Apache fixture, operational requirements and open acceptance gates. Continue the bilingual editorial and manual booking review independently of hPanel deployment.

The owner asked to continue from the original storefront design in `main`. Phase A now reuses the established logo header, photo hero, category search and photographic cards. The search filters cards in the browser. The release manifest still allows the same six localized pages. The category grid links to transfer information, and Featured Experiences stays in the full storefront for protected review. The previous Hostinger ZIP predates this design work. Review the revised private build before making a publication decision.

The [private storefront review workflow](private-staging.md) checks the original transfer calculator, legacy trip and localized experience templates without changing their markup or booking gates. It also checks the original homepages with Featured Experiences.

## Hostinger staging separation

The [Hostinger staging isolation and credential procedure](hostinger-staging-isolation.md) records the current Git staging deployment, response gaps, owner-run rotation, and separate authenticated Astro release packaging. The staging security candidate stays off the connected branch pending explicit authorization.

## Booking platform development after Issue #45

The owner withdrew the December 21 public rollout. Prioritize private verification of checkout, MariaDB persistence, operator decisions and customer confirmations. Keep the approved storefront design and WordPress service in place. [Issue #45](https://github.com/Visithurghada/visit-hurghada/issues/45)

Experience checkout sends the reviewed base and display totals in minor units. A new request with a changed total or currency receives HTTP 409 and asks the guest to review the current price. MariaDB can recover the original receipt for the same request key without replacing the stored quote or creating another notification. An experience can still request an individual quotation when the client and server both show inquiry pricing. Public submission and payment gates retain their existing settings.

The approved transfer routes now use the same reviewed-price contract, including the combined price for outbound and return legs. The existing calculator passes its displayed quotation to the guest request. The storage and operator rehearsals check rejection without a new row when a reviewed transfer price changes, followed by receipt recovery for an already stored request.

### Private booking lifecycle rehearsal

The authenticated Compose staging proxy has a fixture-only checkout endpoint using the shared HTTP validation and MariaDB request store. Private Chromium CI starts a reservation for Parasailing, Luxor, a one-way Hurghada Airport transfer, and a return transfer using the existing catalog. It tests stale-price rejection and safe booking retries, mandatory availability attestation, manual receipt reconciliation, and customer access with one-time codes. For each booking the session downloads English and German marked invoice specimens and a payment receipt. The approval and customer views use the original booking snapshot. The public booking endpoint retains its own checkout, legal and publication gates.

A specimen carries a simulation watermark and has no fiscal effect. Production invoices still require issuer/tax data, statutory content and numbering rules. Private workflows use synthetic contacts, isolated MariaDB and manual code handoff. WordPress, production configuration and real payment arrangements are outside this rehearsal.

### Manual settlement administration

The staff-only external ledger records one verified full EUR payment against the immutable quotation of an availability-approved reservation. It stores a unique accounting reference, amount, authenticated operator and recording timestamp. Replays are idempotent and reuse across reservations is rejected, including concurrent submissions. Administrators can filter approved bookings by recorded settlement. Customer confirmations and receipts use the verified ledger without exposing internal evidence. Rehearsal and external records remain separate.

The external ledger is opt-in via `BOOKING_MANUAL_PAYMENTS_ENABLED=1` after applying `database/manual-payments.sql` alongside the existing booking/payment migrations. It stays off in private staging and when a rehearsal or synthetic payment flag is enabled. Rehearsals use fixture-only DBs, and recovery verifies both ledger tables. Before operational enablement, obtain approved reconciliation evidence rules and ownership, support procedures for corrections and refunds, payment responsibilities, and approval for any fiscal invoice or real delivery. No deposit, partial collection, refund or tax policy is assumed.
For an operational pause, set `BOOKING_MANUAL_PAYMENTS_READ_ONLY=1` while keeping the ledger enabled so customer receipts and verified payment status remain available. Before rolling back to a build that cannot read the ledger, disable customer access and use staff-led reconciliation and communication. Preserve both ledgers and their audit records during recovery.

### Approved flexible payment policies

Issue #45 authorizes private development of supplier defaults and product overrides. On the existing Suppliers screen an administrator can approve a supplier policy or a catalog product/transfer-route override with a reference to the actual approval. Full payment, fixed EUR-cent deposits, and decimal percentage deposits are supported. Percentages are stored as basis points. Policy approval has no seeded commercial values. Product rules take precedence. Without an override, the system uses the unique active supplier for the departure, falling back to the unique active product assignment. Reviewers attest that the guest agreed to the displayed policy before confirming.

Apply `database/flexible-manual-payments.sql` after the existing manual ledger and supplier migrations, with staff payment writes paused. The additive migration reserves historical accounting references and keeps historical reservation and payment rows intact. Historic reservations without a terms snapshot continue using their original full-payment workflow. Enable new policy approvals and snapshots only with `BOOKING_FLEXIBLE_PAYMENT_TERMS=1` alongside the existing external manual-payment and supplier administration gates. Leave these settings disabled for public operation. The rehearsal and synthetic payment flags remain isolated.

Deposit deadlines are elapsed days from confirmation, and balance deadlines are calendar days before the booked departure at the same Egypt-local departure time. The server rejects schedules whose deadlines have passed or conflict. Approved terms snapshot the exact amounts, absolute deadlines, and policy revision in the reservation approval transaction. Changing policy revisions affects future confirmations only.

A manual receipt records a verified external payment. A refund records money already returned against a receipt. A correction reverses an erroneous payment or refund with explicit evidence and preserves the original event. Refunds and corrections require an audit reason. A fully returned ledger stops collecting a balance, while a partial refund reopens the unpaid portion of the agreed total. Corrections can reopen a fully returned ledger when they reverse the erroneous refund. Staff can pause writes without removing read access to verified receipts. Preserve these tables and associated evidence during recovery, and close customer access before rolling back to a build that cannot render the ledger correctly.

Customer documents use booked payment terms and settled transactions. Individual receipt downloads stay behind the customer's booking session. Fiscal invoices remain gated pending issuer, tax, document numbering, and other accounting approvals. No provider, card payments, production releases, or real contact data are used by the private rehearsal.

### Private liveaboard reservations

The protected operator route `/admin/liveaboard/` reuses the MariaDB vessel, departure, cabin and hold foundation. Apply `database/liveaboard-reservations.sql` after the inventory, suppliers and booking migrations. The separate `BOOKING_PRIVATE_LIVEABOARD_ENABLED` gate accepts only the existing isolated CI and Compose database identities. Staff requests require authenticated operator access, same-origin POSTs and CSRF. Guest contact addresses must use `.test`, and the notification job skips liveaboard rehearsal rows. Public liveaboard inquiry and booking gates are unchanged.

Administrators register a vessel profile and source-backed sailing manifest. The manifest contains the vessel and supplier IDs, local boarding time, both ports, dates, itinerary, capacity, minimum, hold duration, cancellation text, concrete cabin IDs/categories/decks, and EUR-cent rates and charges. The approved rate set belongs to that sailing, so different dated sailings can carry seasonal terms. Optional rental and other extras are configured as charges per booking or per guest. Offer codes carry an explicit basis-point discount applied to the cabin fare and a UTC booking cutoff. A single supplement applies to single use of a multi-berth private cabin. Configuration contains no production values. A sailing needs verifiable supplier confirmation and the configured participant minimum before staff can approve reservations.

A sailing lock serializes holds and confirmation. Administrators can pause and resume new holds with an audit reason, and staff can request a specific cabin within the chosen category. Confirmed allocations survive the original hold expiry; expired or declined holds release automatically. Existing active legacy holds are treated conservatively. Shared cabins may require the party to choose a compatible accommodation group; staff never infer it from names. Half and full charter requests remain tracked inquiries without quotes or holds. Liveaboard approval uses the existing booking detail, availability attestation, agreed payment policy and manual ledger. Product overrides precede the sailing supplier's default. Customer receipts use the private watermark.

Approved vessel photography, supplier sailings and cabins, exact prices, fees and rental schedules, cancellation conditions, participant and charter allocation rules, and legal acceptance still require business evidence before any public implementation can be activated. The current module does not issue commercial receipts, contact customers, accept real payments, or change WordPress. Supplier manifests are registered as fixed sailing records. Staff can correct the passenger manifest with an audit reason while preserving booked group size and cabin allocations. Editing an already registered sailing, changing a confirmed party’s cabin allocation, and binding charter inquiries to exclusive inventory require a controlled follow-up workflow before commercial use.

### Private liveaboard amendments and charter operations

Apply `database/liveaboard-operations.sql` after the Liveaboard reservation, customer change, and payment migrations. The private dashboard records sailing proposals with supplier evidence, before and after details, and an inventory impact assessment. A separate administrator must decide. Approval repeats the vessel calendar and inventory checks, requires agreement from affected confirmed guests, and rejects active provisional holds, active charters, stale impact, and changes that put embarkation before an agreed balance deadline. Published offers and recorded payment terms are retained. Even if the quoted total stays the same, a sailing or cabin change invalidates a reviewed provisional quote.

A confirmed cabin move follows the booking-and-sailing lock order, stays in the booked category and respects target capacity and sharing. Confirmed cancellation releases inventory and blocks additional payment recording. The original quotation, confirmation details and ledger remain accessible. Staff handle settlement through the existing refund and correction workflow. Approved actions can resolve the customer's existing request and are audited. Customer sessions show current itinerary, cabin and cancellation state in both languages and can download the original confirmation, history receipts and current documents as applicable.

Charter rules are approved per supplier and sailing. A half charter claims only named cabins, and a full charter claims all cabins. Claims participate in the same inventory and ship capacity checks as individual reservations, including expiry and concurrent attempts. Staff confirm or release exact claim IDs with evidence. Actual charter rates, guest terms and approval of supplier rules remain commercial dependencies. Private fixtures demonstrate allocation only. No public checkout, communication, online payments, or fiscal invoices are enabled.
