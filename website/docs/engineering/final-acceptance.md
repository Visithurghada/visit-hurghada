# Final acceptance and defect register

The integrated booking baseline is `4df19e3`. The [main Astro suite](https://github.com/Visithurghada/visit-hurghada/actions/runs/48111409915) and [private Docker suite](https://github.com/Visithurghada/visit-hurghada/actions/runs/48111415188) record its verification. The booking and restore suites use isolated synthetic data. Owner screenshots and booking PDFs stay in the private review package outside Git.

## Verified engineering findings

| Priority | Finding | Resolution or evidence |
| --- | --- | --- |
| P1 | The public checkout sidebar made a free cancellation claim while the policy was still under review. | #32 hides the claim until the booking and legal policy gates are approved. Chromium checks both languages. |
| P1 | Shared login throttling needed evidence across running app instances. | #32 tests 16 simultaneous attempts against two Node processes backed by one MariaDB store. The staging test verifies that varying client-supplied forwarding headers does not divide the shared peer's budget. Production ingress identity remains open. |
| P1 | Expired customer sessions must lose access to booking documents. | #32 checks that the PDF request returns 404 after session expiry, alongside the existing one-time redemption, role, origin, CSRF, revocation and booking-scope tests. |
| P1 | A cash instruction appeared alongside a synthetic receipt. | #32 rehearses both portal languages, verifies conditional payment text, and keeps synthetic status explicit. |
| P2 | Long documents needed pagination evidence and stable continuation headings. | #32 checks five-page bilingual examples and text extracted from real synthetic bookings. |
| P2 | Earlier visual captures reached checkout with no experience or transfer selected. | #32 captures an eligible synthetic Luxor selection and a populated Hurghada Airport quote for each locale and viewport. |
| P2 | The integrated homepages emitted no structured data. | The follow-up adds Organization and WebSite metadata from the existing business configuration. The public-build audit verifies the bilingual homepages and avoids schema claims on checkout. |

## Open launch and owner decisions

| Priority | Open item | Decision or follow-through |
| --- | --- | --- |
| P0 | Production contact verification, customer identity delivery, ingress, monitoring and recovery ownership. | Remain gated. Approve an identity procedure and rehearse trusted edge attribution against representative private infrastructure. Confirm budget and operational ownership in the [runbook](production-operations.md). |
| P0 | Live payment provider, legal approval, and explicit production authorization. | Production payments and bookings remain disabled. Confirm provider, terms, privacy, cancellation and authorization before any gate changes. |
| P1 | All 15 legacy trip pages lack a canonical and are outside the sitemap. | Map legacy experiences to owner-approved localized equivalents before canonical, indexing or redirect changes. Product structured data requires corresponding verified product information. The separate [35-entry decision register](legacy-url-decisions.csv) stays intact. |
| P1 | Liveaboard and some experience imagery remains pending in protected content. | Supply approved photography and usage rights. Liveaboard departure-specific rates, inclusions and charter allocation rules remain commercial dependencies. |
| P2 | Visual polish and language breadth. | Owner review should evaluate text-heavy marketing image crops, the checkout journey, and the English-only administration interface. Layout and keyboard samples do not establish accessibility conformance or production performance. |

## Reproduce the local SEO evidence

From `website/`, run `npm run build`, then `python3 scripts/audit-wordpress-migration.py --verify-cutover dist docs/engineering/wordpress-migration-matrix.csv docs/engineering/legacy-url-decisions.csv`. This local check reads the committed matrix and build only. It checks six indexable sitemap URLs and two noindex checkout pages, reciprocal localized alternates, 94 same-site links on matrix pages and 208 on the legacy trip pages. It verifies that 64 protected previews and all 35 unresolved legacy URLs are absent from the public build. The integrated SEO regressions cover registered route and redirect behavior. Production redirect rules, canonicals, publication and indexing gates were left in their existing state.
