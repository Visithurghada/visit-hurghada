# Phase A static storefront readiness

**The original storefront design is approved. Whole-domain cutover is a no-go.** The December 21, 2026 target remains conditional on approval of a route-scoped rollout, legal review and a successful private rehearsal of the actual ingress and rollback. Keep WordPress serving while those conditions are unresolved. [Owner decision register](owner-commercial-direction.md)

## Candidate page inventory

| English | German | Scope |
| --- | --- | --- |
| `/en/` | `/de/` | Informational homepage and short Red Sea destination introduction, with contact and transfer links. |
| `/en/transfers/` | `/de/flughafentransfer/` | Hurghada Airport arrival information and contact for inquiries. This build has no quotation or booking form. |
| `/en/contact/` | `/de/kontakt/` | Existing company name and verified contact configuration. |

The offline candidate also renders `/` as an English alias with canonical `/en/`. Retain the existing WordPress root in a partial rollout until its replacement, navigation and fallback coverage are separately approved. The [route manifest](../../src/data/phase-a-routes.json) records an unapproved release. Selected activities, tours, diving, full destination guides, experience offers, liveaboards, hotels and legal pages remain protected. The build reuses the established images and accessibility layout. Its informational views carry no transactional controls or new fares, claims of availability or unapproved legal terms.

## SEO coverage and no-loss routing

The [disposition report](phase-a-url-dispositions.csv) reconciles all 62 observed WordPress sitemap URLs. Three source paths have Phase A candidate equivalents, 15 are protected trip products, 35 remain unresolved, and nine fall outside Phase A. Only `/` shares an exact path with the observed WordPress sitemap. The candidate sitemap lists six canonical localized URLs and excludes the root alias. Each bilingual pair has reciprocal alternates. The [inactive redirect proposal](inactive-redirect-proposal.json) remains outside application routing.

1. Retain the existing WordPress origin and its entire current URL space, root, content and sitemap. Do not copy the candidate over the existing WordPress document root. Preserve unknown and unlisted paths, assets and query strings at the WordPress origin.
2. If the owner approves a shared-domain pilot, first verify an ingress that can route an exact bilingual path allowlist to a separately versioned static origin. Confirm that each allowlisted URL is free of conflicting WordPress routes and that static assets cannot shadow existing WordPress assets. Keep the existing root and sitemap on WordPress until equivalent indexed paths and sitemap ownership are approved. If the existing plan cannot safely split routes, keep the production domain on WordPress until enough equivalents are approved and a separate migration is authorized.
3. Before any authorized change, take the live URL and header inventory, redirects, DNS and TLS records, WordPress files and database backup, plus the current routing revision. Verify rollback access, then rehearse the exact allowlist with a private mirror of the document root and WordPress origin. Precheck every observed URL for equivalent content or its unchanged WordPress behavior. A matching title alone does not establish parity.
4. Rollback restores the previous routing revision or turns off the explicit Astro allowlist. Verify the WordPress root and current sitemap plus historical sample URLs and both locale entry points. Keep the WordPress data and origin intact throughout. New redirects or sitemap changes require individual approvals and a subsequent release.

The local HTTPS fixture exercises directory indexes, both languages, protected routes returning 404, disabled transactional endpoints, canonical metadata and the allowlist/rollback decision against a mock WordPress origin. It checks keyboard skip links, failed images and responsive overflow. Chromium timing records domestic loopback only; actual hosting performance, complete accessibility conformance, origin TLS, caching and WordPress restoration still need private validation on the selected infrastructure. The bundle contains a `Disallow: /` review robots file and the fixture adds `X-Robots-Tag: noindex, nofollow`; altering those controls requires a separate authorized release.

## Existing Hostinger capabilities

The owner confirmed Hostinger Business Web Hosting and separate preview app controls. The isolated temporary preview is reachable, but its edge behavior and the proposed shared-domain routing still require verification. [Hostinger preview evidence](hostinger-business-preview.md) · [Operations requirements](production-operations.md)

| Needed for Phase A | Dashboard or operational evidence |
| --- | --- |
| Independent static document root | Confirm subdomain or origin root controls, directory `index.html`, real 404s, correct XML/TXT content types, and separate versioned release folders. |
| HTTPS and private rehearsal | Confirm custom-domain certificates, HTTPS enforcement, protected preview and access logs, cache/header control, and who owns certificate renewal. |
| No-loss shared-domain routing | Confirm exact-path routing to separate roots/origins, WordPress fallback preserving the path/query, asset namespace separation and an immediate rollback switch. Ordinary static file hosting does not establish these controls. |
| Operational recovery | Confirm WordPress file/database backups, restore access, last restore exercise, monitoring notifications and rollback ownership. |

Phase B additionally requires a supported persistent Node runtime, process lifecycle and worker scheduling, protected environment variables, compatible MariaDB and private network access, migrations and restore, private admin ingress, trusted proxy attribution and rate limiting, and approved communication delivery. Those capabilities are independent of Phase A static hosting.

**Owner evidence request.** The owner confirmed Business Web Hosting and a separate Node app. Verify whether the dashboard offers separate document roots, certificate controls, exact-path routing with WordPress fallback, and site backup/restore. Screenshots of those control names are enough. Keep credentials, account identifiers and secret values out of the evidence.

## Owner acceptance and ranked blockers

| Priority | Needed before approval |
| --- | --- |
| P0 | Approve the exact route-scoped topology and prove preservation of the live WordPress URL space and sitemap. Full replacement fails the coverage check. |
| P0 | Verify the actual private edge and rollback controls, or keep WordPress in service. |
| P0 | Verify English and German functionality on the exact privately hosted candidate and approve applicable legal and privacy notices for the chosen scope. No legal drafts are included in this candidate. |
| P0 | Record explicit approval for the final commit, hosting upload and path changes, release window, operator, rollback owner and review-gate changes. |
| P1 | Approve hero and transfer imagery and confirm media usage rights, contact details, localized wording and intended customer inquiry flow. Hold detailed product and category content until approved. |
| P1 | Decide each of the 15 protected trip mappings and 35 unresolved historical dispositions before any corresponding redirect or indexing change. |
| P2 | Repeat keyboard, accessibility and performance checks across viewports on the actual private host. |

No hosting purchase, public upload, DNS change, live WordPress modification, public booking, payments or indexing activation is part of this rehearsal.

The [Hostinger and owner acceptance checklist](phase-a-hostinger-acceptance.md) records the current capability gaps, offline and authenticated private review methods, and the tested indexing isolation in the inactive overlay model.
