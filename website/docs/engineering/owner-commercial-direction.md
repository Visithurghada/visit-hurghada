# Owner commercial decisions and phased launch

The owner brief of December 8, 2026 approves preparation of the following changes. The implementation and private evidence can be reviewed independently of go-live authorization.

| Decision | Recorded direction |
| --- | --- |
| WordPress 11911 | Replace Topaz Floating Resort with Sea Pirates Egypt M.Y. TOPAZ. Keep the existing route and the protected EN/DE review until publication and redirect authorization. |
| WordPress 11714 | Replace Orange Island with Orange Bay. Preserve the existing route while the localized candidates are protected. |
| Other WordPress URLs | Prepare verified mappings. Resolve the 35 unresolved dispositions with specific evidence and keep uncertain equivalence open. |
| Payments and confirmation | Begin commercial booking with supplier verification, operator confirmation and manually arranged payments. The existing synthetic gateway remains isolated. |
| Hosting, confirmed December 9, 2026 | Hostinger Business Web Hosting for visit-hurghada.de. Owner reports MySQL, phpMyAdmin, FTP and SSH in hPanel and a separate Node.js app on a temporary Hostinger hostname. Evaluate existing hosting first. |
| Phase A content, approved December 9, 2026 | Owner approved the informational content for the existing bilingual homepage, transfer and contact pages. Legal approval, media rights and production authorization remain open. |
| Original storefront design, approved December 9, 2026 | Continue with the existing blue-header homepage, photographic category cards and Featured Experiences, airport transfer calculator, and trip pages from `main`. Owner approved the design after private desktop and mobile captures of the full storefront at `90a5a68`. Phase A remains informational. Hosted functional acceptance, product publication and production cutover authorization remain open. |
| Private walkthrough | The owner confirmed all seven walkthrough checks on PR #54 at `897b0387ac2bbf4aae5f7dca750ff287be86a274`. Formal acceptance and public deployment authorization remain open. |
| Release, updated December 17, 2026 | The owner withdrew the December 21 Phase A rollout and disabled the scheduled release. Keep WordPress serving while the booking platform is developed and verified privately. A public release requires fresh explicit approval of the revision and scope. [Issue #45](https://github.com/Visithurghada/visit-hurghada/issues/45) |

## SEO and product readiness

The [15 trip register](legacy-trip-decisions.csv) and [35 additional decisions](legacy-url-decisions.csv) remain separate. The [inactive redirect proposal](inactive-redirect-proposal.json) is generated against the WordPress matrix and SEO registry. An unprefixed legacy URL proposes the English equivalent. Both locale paths are retained for alternate planning, and the audit rejects chains, duplicate targets and homepage fallback. A protected preview establishes an editorial destination only. Future redirect approval requires public availability, self-canonicals, reciprocal hreflang, independent authorization and a single permanent hop. Existing production routing stays gated.

M.Y. TOPAZ and Orange Bay have approved replacement identities. M.Y. TOPAZ remains inquiry-only in protected review. Current cabin categories, facilities, scheduled dates, cabin and berth inventory, rates, inclusions, diving qualification rules for specific departures, image rights and half/full charter conditions require supplier confirmation. Orange Bay retains its English and German draft content and existing source-backed pricing. Verify commercial terms and media rights before publication.

## Manual booking rehearsal

The existing intake, quote snapshot, idempotency, operator decision and inventory tests establish the pending-to-approved path. Operators must verify supplier availability before confirming. The confirmation wording describes arranging payments separately when the customer selected manual arrangements. It never asserts receipt. The new administrator-only rehearsal records a full approved EUR quote after explicit receipt attestation using a fixture reference. The record stores the operator and UTC timestamp, accepts repeat requests idempotently and rejects conflicts. It sits in a separate rehearsal table and never updates a booking decision, customer-facing payment state, or gateway ledger. The recovery rehearsal verifies its persistence.

Production manual settlement still needs approved payment methods, a communication channel, finance roles and an approved correction/reversal procedure. Customer identity verification and delivery remain gated; synthetic records are never migrated into a live ledger. Current bilingual confirmations and PDFs are reviewed privately. No deposits, refunds, cancellation terms or online-provider conditions were assumed.

## Existing hosting assessment

Historical repository evidence confirms a Hostinger static build and a password-protected editorial endpoint that returned HTTP 401. The owner confirmed the provider, Business subscription and listed dashboard facilities. Exact ingress, database engine/version, resource quotas and temporary-app behavior require a private rehearsal. The [Hostinger Business runbook](hostinger-business-preview.md) records the current evidence and deployment settings. [Historical evidence](wordpress-astro-migration.md) · [Operations requirements](production-operations.md)

| Capability | Verified for existing hosting | Decision needed |
| --- | --- | --- |
| Astro static output and protected editorial setup | Hostinger historical evidence | Confirm current plan, rollback storage and private staging availability. |
| Domain routing, HTTPS, secure admin | Historical web service evidence | Confirm current TLS ownership, access control, logs and rollback. |
| Managed Node and environment secrets | Separate Node app reported by owner | Verify exact runtime, managed port, restart, cron and secret scope. Always-running workers are outside shared hosting. |
| MariaDB and private database networking | MySQL and phpMyAdmin controls reported by owner | Verify actual engine/version, network isolation, permissions and restore access. |
| Reverse proxy and trusted client identity | Unknown | Verify trusted peer and header policy, throttling and upstream isolation. |
| Backups, monitoring and rollback | Unknown | Confirm ownership, retention, alert delivery, restore drill and paired build retention. |

| Option | Planning cost per month, excluding tax | Evaluation |
| --- | --- | --- |
| A. Existing hosting only | Existing subscription; no known incremental hosting cost | Preferred for Phase A if current static, TLS and rollback capabilities are confirmed. Booking needs every runtime and data requirement verified. |
| B. Existing static hosting and separate application/database | Existing subscription plus estimated €65–180 | Consider for Phase B if Node or private MariaDB capability is absent from the existing plan. |
| C. Dedicated or managed migration | Estimated €20–55 for one managed-by-operator VM, €65–180 for separated app and managed database, or €160–400+ for redundant infrastructure | Consider only if operational needs cannot be met with A or B. These are planning bands, not provider quotes. |

## Launch schedule and blockers

The [publication manifest](phased-publication.json) is a private planning artifact. Existing storefront build membership does not establish approval for public release of this revision.

- December 8–11, 2026. Review the commercial identity decisions, confirm the hosting plan and complete the private release verification.
- December 12–16. Obtain owner visual acceptance, review ready localized copy and rights, and decide the minimum legal and operational evidence for the informational storefront.
- December 17–20. Rehearse the approved scope and rollback privately. Record authorization, release ownership and constraints. Any open Phase A blocker moves the launch date.
- December 17 update. The December 21 target is withdrawn. Private booking-platform implementation and acceptance evidence take priority. No replacement public date is committed. [Issue #45](https://github.com/Visithurghada/visit-hurghada/issues/45)
