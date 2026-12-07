# Visit Hurghada migration roadmap

Updated 2026-12-07. See [migration evidence](wordpress-astro-migration.md) for architectural decisions, feature history and cutover checks.

## Implemented

- Astro serves the existing international routing and SEO architecture. The approved English and German Transfers and Contact pages have public routes. Other content and redirects use independent gates. Hosting-level HTTP redirects remain a cutover task.
- Transfer checkout has Hurghada Airport and intercity pickup areas, exact pickup and drop-off details, per-leg Egypt times and airport flight details, one-way and return pricing, and two vehicle capacities. The approved catalog holds 30 directional fares per vehicle. The approved intercity routes include Cairo city. Cairo Airport transfers are outside the current scope.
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

- Main baseline `5ba2124` passed [Astro CI](https://github.com/Visithurghada/visit-hurghada/actions/runs/47884189077) including MariaDB integration.
- Local regression passed on main (10,042 tests) and this milestone (10,044 tests), with full test registration. Each static build generated 24 HTML pages and excluded development routes. Both booking-server builds passed the smoke check for public routes and gated requests.
- Transfer pickup time coverage lives in `test:private-transfers`, `test:transfer-checkout` (EN/DE Chromium), and `test:booking-request` (intake before storage).
- The SEO test fixtures use same-line JSON import attributes, which Node and TypeScript both parse. The Astro CI workflow runs the repository TypeScript check before regression tests.
