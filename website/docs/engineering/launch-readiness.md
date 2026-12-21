# Visit Hurghada launch readiness

The owner withdrew the December 21 informational rollout on December 17, 2026. WordPress continues to serve the public site. The next release decision requires private end-to-end booking evidence and explicit owner authorization for the exact revision and scope. [Issue #45](https://github.com/Visithurghada/visit-hurghada/issues/45)

## Decision register

| Priority | Decision | Status and acceptance evidence |
| --- | --- | --- |
| Accepted | Website design | Owner approved continuing with the original homepage, transfer calculator and trip layouts from `main` on December 9, 2026 after the private captures at `90a5a68`. [Owner decision](owner-commercial-direction.md) |
| P0 | Hosted functional acceptance | Open for the final candidate. Confirm the revised Phase A build and its host protections. Review checkout, admin, synthetic payment and confirmation separately before the booking phase. |
| P0 | Legal content and policies | Open. Record approved bilingual terms, privacy, cancellation, effective dates and publication sign-off. |
| P1 | WordPress URL mappings | Open. Record each approved action in the [15 trip register](legacy-trip-decisions.csv) or [35 additional dispositions](legacy-url-decisions.csv). The owner approved the M.Y. TOPAZ and Orange Bay replacement identities. Publication and redirect authorizations remain open. |
| P1 | Media rights and photography | Open. Confirm usage rights, approvals and final media for each product. Five of the legacy trip candidates lack approved images. |
| Separate project | Liveaboard reservations | Excluded from Visit Hurghada booking launch; preserve informational pages and existing protected source. Verify promotion-specific content and media rights before publication. |
| P0 when payments are in scope | Payment provider | Open. Approve an eligible provider and contract, commercial terms, finance controls and sandbox evidence. Current payments are synthetic. Initial commercial operation uses manual arrangements; an online provider is not a storefront prerequisite. |
| P0 for production customer access | Customer contact verification | Open. Approve the identity procedure, delivery channel, staff controls and revocation path. Current access codes remain isolated. |
| P0 | Production hosting | Hostinger Business is confirmed. Actual exact-path routing, WordPress fallback and rollback remain open for the Phase A overlay. [Phase A hosting verification](phase-a-hostinger-acceptance.md) |
| P0 | Trusted ingress | Open. Approve proxy identity handling, production rate limits and representative multi-instance checks. |
| P0 | Backup ownership and recovery | Open. Name responsible operators and approve encrypted storage, retention, recovery targets and a representative restore exercise. |
| P0 | Production release authorization | Open. Record the approved revision, cutover window, release and rollback owners, and explicit gate changes. |

## Engineering verified

The integrated booking rehearsal exercises catalog activation and rollback, date-specific pricing, supplier verification, concurrent capacity allocation, duplicate submissions, operator approval, signed synthetic payments, refunds, customer access, bilingual PDFs and isolated restoration. The [recovery runbook](./recovery-rehearsal.md) identifies which records and Git files the check compares. The [migration roadmap](./migration-roadmap.md) records the integrated build and test revisions.

The [WordPress migration matrix](./wordpress-migration-matrix.csv) and [35-entry legacy decision register](./legacy-url-decisions.csv) distinguish observed URL identities from proposed replacements. The regression and production build checks cover canonicals, language alternates, sitemaps, structured data and public route exclusions. The protected editorial replacements are technically reviewable. Retirement, consolidation and redirect decisions require the evidence and approvals recorded in the [decision notes](./legacy-url-decisions.md).

## Engineering incomplete

Provider-specific event normalization, hosted payment links and settlement reconciliation depend on an approved provider. The existing synthetic EUR contract and checks exercise full payment only. Customer access uses a staging-only operator code. A production delivery implementation depends on an approved identity-verification process and channel. The administration interface currently uses English. PDFs use available reservation fields and omit details absent from the stored snapshot.

## Owner acceptance required

Verify English and German navigation, media, contact details and inquiry behavior on the final private Phase A build. For the later booking phase, review checkout, the customer portal, bilingual confirmations and the administration dashboard. Confirm remaining legacy URL identities and equivalent destinations with analytics or other operational evidence. [Private staging guide](./private-staging.md)

## Commercial information required

Confirm approved activity, excursion and transfer supplier data, inventory, rates, deposit policies, cancellation conditions and commercial terms before those fields appear in checkout or booking documents. Liveaboard promotion still requires verified content and media rights, but sailing inventory, cabin rates and charter operations belong to the separate booking system.

## Legal review required

Approve the localized terms, privacy, cancellation and related publication gates, and the procedures for contact verification, customer message handling and backup retention. The legal drafts remain under review gates.

## Payment provider decision required

Confirm eligible providers for the Egyptian-registered business and target customers, including currencies, settlement and disputes, and approve a provider before sandbox integration. See the [provider acceptance criteria](./commercial-acceptance.md#payment-provider-acceptance).

## Infrastructure and operations decisions required

Confirm trusted ingress address and rate-limit policy, monitoring, production TLS, credential ownership, encrypted backup storage, retention, recovery targets and named recovery operators. The [recovery decision register](./commercial-acceptance.md#recovery-decisions) records the missing decisions. The isolated restore time measures only the synthetic exercise.

## Explicit production authorization required

DNS and WordPress cutover, public booking, production customer access, actual message delivery, live payments, unapproved publication, indexing changes and redirects remain gated. Release ownership and rollback authority must be recorded before a production cutover.
