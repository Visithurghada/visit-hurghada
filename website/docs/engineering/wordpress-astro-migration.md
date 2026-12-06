# WordPress-to-Astro migration evidence

## Baseline

- Main was verified at `0eb8c04c1d10a23505629cc8782514da3cab2f39`. The working tree was clean. The remote development and SEO category branches were already ancestors of main.
- The previous successful main Astro CI run was [47443866691](https://github.com/Visithurghada/visit-hurghada/actions/runs/47443866691) at `1089c87572ccbe4c6c94396b2c51481543a07911`. The detached baseline completed the local regression suite and produced 20 HTML pages. Astro's agent-mode auto-backgrounding initially exited the process supervised by the related-preview regression. The baseline was rerun with `ASTRO_DEV_BACKGROUND=1`. The regression now explicitly uses `--ignore-lock` to keep its isolated child in the foreground.
- The migration inventories are `src/data/seo-url-registry.json`, `src/data/experience-routes.json`, `src/data/category-registry.json`, and `src/data/experiences/metadata.json`. The baseline contains 15 legacy tours, 16 experience identities with zero publication approvals, and six category identities across English and German with zero approved locale entries.

## Private transfers

The transfer catalog defines seven airport and eight intercity connections in both directions. Sedan capacity is three passengers and two suitcases. Minivan capacity is eight passengers and eight suitcases. A one-way quote uses one vehicle tariff. A round trip requires both directional vehicle tariffs. The catalog accepts approved EUR amounts in integer cents, with a source reference for every tariff. Guide and ticket entries for Luxor and Cairo also require an explicit charging basis. On 2026-12-06, the owner supplied approved EUR fares for 18 directional routes, with both vehicle rates for each. The 12 other intercity directions and the Luxor and Cairo add-ons remain unpriced.

The English and German development-only checkout previews live at `/dev/transfers-en/` and `/dev/transfers-de/`. They use the existing checkout currency configuration and conversion functions. They validate Egypt-local travel times, vehicle capacity, per-leg pickup, drop-off and airport flight details, and display a review summary. The previews do not route transfer data through the tour-specific participant and pickup pricing contracts. No transfer contact, legal consent, request persistence, reservation or payment is active.

## Publication and SEO

Category pages use the existing independent locale publication gates. The homepage, header, sitemap and prior category alias share these gates. The localized page uses the registered experience membership and published experience cards. Canonicals and alternate links use resolved public destinations. The sitemap lists the canonical homepages and any approved categories, experiences and legal pages. The category alias test checks the Astro development server's 301 response. A production HTTP 301 for a static build requires hosting support.

Legacy WordPress pages continue to render from the existing migration data. Their experience redirects remain gated and are pending a verified destination mapping and the production serving configuration. The checkout pages are excluded from indexing. Existing responsive image components and optimization tooling are reused.

## Activation dependencies

- Supply tariffs for any remaining intercity directions that should be bookable, plus the Luxor and Cairo guide and ticket catalogue and charging rules. Confirm transfer availability, operating constraints, request handling and applicable legal terms.
- Approve category copy, localized experiences and legal documents using the existing registries. Verify each legacy redirect target before activation.
- Enable the authorized booking-request backend, persistent consent records and availability confirmation before accepting requests. Configure transaction and payment integrations only once authorized providers and credentials exist. The repository currently disables production checkout, the request backend and legal submission.
- No deployment was performed. Hosting-level redirects, production performance and transaction smoke tests remain pending.

## Verification commands

Run `npm run test:private-transfers`, `npm run test:transfer-checkout`, `npm run test:category-pages`, `npm run test:registration`, `npm run images:validate` and `npm run validate` from `website/`. The GitHub Astro CI workflow additionally verifies the production build excludes development routes.

## Booking intake and notifications

The booking intake service reuses the existing quotation and legal validation. It requires both checkout and legal submission to be enabled and accepts only verified legal fingerprints. The storage adapter must commit the normalized request and notification to `info@visit-hurghada.de` in one transaction. Duplicate submission keys must be handled atomically so retries do not send duplicate emails.

Customers select either cash on the trip day or an online payment link. The operator approves the request first and emails the link manually. The intake service neither sends a payment link nor takes payment.

The service is covered by the booking request suite using an in-memory test callback and synthetic legal approvals. The HTTP transport, durable storage adapter and email delivery are still required. The static Hostinger staging build does not expose a booking submission endpoint. Booking, legal and email activation settings remain disabled.
