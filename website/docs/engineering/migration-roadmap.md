# Visit Hurghada migration roadmap

Updated 2026-12-07. See [migration evidence](wordpress-astro-migration.md) for architectural decisions, feature history and cutover checks.

## Implemented

- Astro serves the existing international routing and SEO architecture. The approved English and German Transfers and Contact pages have public routes. Other content and redirects use independent gates. Hosting-level HTTP redirects remain a cutover task.
- Transfer checkout has Hurghada Airport and intercity pickup areas, exact pickup and drop-off details, per-leg Egypt times and airport flight details, one-way and return pricing, and two vehicle capacities. The approved catalog holds 30 directional fares per vehicle. Cairo city fares are separate from Cairo Airport.
- The booking server recalculates transfer quotes and validates guest details and legal acceptance. Storage commits a pending-approval request and operator notification together. The reference confirms receipt for manual review. Payment preferences are cash on the trip day or an operator-issued link after approval.
- The shared quote engine validates both pickup times against the Africa/Cairo timezone and compares resolved instants. Checkout explains skipped and repeated local times in English and German. Guests choose an unambiguous time because the form has no offset selector.

## Open work and dependencies

1. Review [PR #11](https://github.com/Visithurghada/visit-hurghada/pull/11) for empty menus and capacity filtering. Review [PR #6](https://github.com/Visithurghada/visit-hurghada/pull/6) for the recorded legal publication approval and review the [private booking staging comparison](https://github.com/Visithurghada/visit-hurghada/compare/main...feature/private-booking-staging) for its recorded synthetic notification and schedule checks. Reconcile staging changes individually before promotion.
2. Confirm Cairo Airport pickup and drop-off locations, supported directions, fares per vehicle per direction, and operating constraints before adding bookable routes. Confirm the Luxor and Cairo guide and ticket rates and charging basis if those extras will be offered.
3. Confirm the transfer availability and operator approval workflow and independently verify approved effective dates and legal fingerprints before enabling requests. Exercise the protected booking server with an isolated database and synthetic customer details. Verify the customer reference, operator review, and notification handling.
4. Review the localized editorial drafts and experience catalog. Confirm production redirect rules against legacy URLs, reciprocal alternates, sitemap and rollback before any authorized cutover.

## Verification

- Main baseline `5ba2124` passed [Astro CI](https://github.com/Visithurghada/visit-hurghada/actions/runs/47884189077) including MariaDB integration.
- Local regression passed on main (10,042 tests) and this milestone (10,044 tests), with full test registration. Each static build generated 24 HTML pages and excluded development routes. Both booking-server builds passed the smoke check for public routes and gated requests.
- Transfer pickup time coverage lives in `test:private-transfers`, `test:transfer-checkout` (EN/DE Chromium), and `test:booking-request` (intake before storage).
- The focused strict TypeScript check of the transfer validator passes. The standalone repository-wide TypeScript check reports the same parser errors on main and this branch in the JSON import attributes in `seo-experience-routes.test.mjs` and `seo-routing-api.test.mjs`. There is no configured lint task.
