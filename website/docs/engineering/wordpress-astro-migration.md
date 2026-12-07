# WordPress-to-Astro migration evidence

## Baseline

- Main was verified at `0eb8c04c1d10a23505629cc8782514da3cab2f39`. The working tree was clean. The remote development and SEO category branches were already ancestors of main.
- The previous successful main Astro CI run was [47443866691](https://github.com/Visithurghada/visit-hurghada/actions/runs/47443866691) at `1089c87572ccbe4c6c94396b2c51481543a07911`. The detached baseline completed the local regression suite and produced 20 HTML pages. Astro's agent-mode auto-backgrounding initially exited the process supervised by the related-preview regression. The baseline was rerun with `ASTRO_DEV_BACKGROUND=1`. The regression now explicitly uses `--ignore-lock` to keep its isolated child in the foreground.
- The migration inventories are `src/data/seo-url-registry.json`, `src/data/experience-routes.json`, `src/data/category-registry.json`, and `src/data/experiences/metadata.json`. The baseline contains 15 legacy tours, 16 experience identities with zero publication approvals, and six category identities across English and German with zero approved locale entries.

## Private transfers

The transfer catalog defines seven airport and eight intercity connections in both directions. Sedan capacity is three passengers and two suitcases. Minivan capacity is eight passengers and eight suitcases. A one-way quote uses one vehicle tariff. A round trip requires both directional vehicle tariffs. The catalog accepts approved EUR amounts in integer cents, with a source reference for every tariff. Guide and ticket entries for Luxor and Cairo also require an explicit charging basis. On 2026-12-06, the owner supplied approved EUR fares for 18 directional routes, with both vehicle rates for each. The owner subsequently approved matching airport fares for the 12 city-to-resort directions. Both vehicles now have prices on all 30 directions. The Luxor and Cairo add-ons remain unpriced.

The English and German development-only checkout previews live at `/dev/transfers-en/` and `/dev/transfers-de/`. They use the existing checkout currency configuration and conversion functions. They validate Egypt-local travel times, vehicle capacity, per-leg pickup, drop-off and airport flight details, and display a review summary. The previews do not route transfer data through the tour-specific participant and pickup pricing contracts. No transfer contact, legal consent, request persistence, reservation or payment is active.

## Publication and SEO

Category pages use the existing independent locale publication gates. The homepage, header, sitemap and prior category alias share these gates. The localized page uses the registered experience membership and published experience cards. Canonicals and alternate links use resolved public destinations. The sitemap lists the canonical homepages and any approved categories, experiences and legal pages. The category alias test checks the Astro development server's 301 response. A production HTTP 301 for a static build requires hosting support.

Legacy WordPress pages continue to render from the existing migration data. Experience redirects resolve directly to approved localized destinations once both the global SEO migration and the individual redirect gates are enabled. The Astro development server returns 301 in synthetic tests. The production static host still needs HTTP redirect rules for the final cutover. The checkout pages are excluded from indexing. Existing responsive image components and optimization tooling are reused.

## Activation dependencies

- Supply the Luxor and Cairo guide and ticket catalogue and charging rules for any add-ons to be offered. Confirm transfer availability, operating constraints, request handling and applicable legal terms.
- Approve category copy, localized experiences and legal documents using the existing registries. Verify each legacy redirect target before activation.
- Enable the authorized booking-request backend, persistent consent records and availability confirmation before accepting requests. Configure transaction and payment integrations only once authorized providers and credentials exist. The repository currently disables production checkout, the request backend and legal submission.
- No deployment was performed. Hosting-level redirects, production performance and transaction smoke tests remain pending.

## Verification commands

Run `npm run test:private-transfers`, `npm run test:transfer-checkout`, `npm run test:category-pages`, `npm run test:registration`, `npm run images:validate` and `npm run validate` from `website/`. The GitHub Astro CI workflow additionally verifies the production build excludes development routes.

## Booking intake and notifications

The booking intake service reuses the existing quotation and legal validation. It requires both checkout and legal submission to be enabled and accepts only verified legal fingerprints. The storage adapter must commit the normalized request and notification to `info@visit-hurghada.de` in one transaction. Duplicate submission keys must be handled atomically so retries do not send duplicate emails.

Customers select either cash on the trip day or an online payment link. The operator approves the request first and emails the link manually. The intake service neither sends a payment link nor takes payment.

The service is covered by the booking request suite using an in-memory test callback and synthetic legal approvals. The booking-enabled runtime includes an HTTP endpoint, MySQL adapter and SMTP notification job. The deployed database and outbound mail still need end-to-end verification. The static Hostinger staging build does not expose a booking submission endpoint. Booking, legal and email activation settings remain disabled.

## Booking server deployment

The standard Astro build remains compatible with the existing password-protected PHP/HTML staging site. To exercise the booking server, run `npm run build:booking-server`, then `npm run check:booking-server`. The booking build requires a Node 24 runtime and uses `npm run start:booking-server`. Set `BOOKING_SITE_ORIGIN` to its exact HTTPS origin. Give the app access to an isolated MySQL or MariaDB database initialized with `database/booking-requests.sql`. Configure `BOOKING_DB_HOST`, `BOOKING_DB_USER`, `BOOKING_DB_PASSWORD` and `BOOKING_DB_NAME` as server environment variables.

The same-origin endpoint accepts published experience and private transfer requests after the applicable publication, checkout and legal approval gates pass. The server recalculates quotes, records the accepted document versions and saves a pending notification alongside each request. Request keys provide safe retries before a new request is saved. The public endpoint has a bounded process-local limit. The hosting configuration must verify how client addresses are forwarded before enabling this in production.

The operator notification job uses SMTP over TLS on port 465. Configure `BOOKING_SMTP_HOST`, `BOOKING_SMTP_USER` and `BOOKING_SMTP_PASSWORD` on the server. Schedule `npm run booking:send-notifications` after transactional email is enabled. The job leaves failed messages pending and uses a stable message identifier on retries. SMTP cannot guarantee exactly-once delivery if the server accepts mail and recording that delivery fails.

Before enabling requests, approve the actual bilingual legal documents and confirm applicable terms for each booking product. Deploy the booking runtime privately, apply the database schema and verify one synthetic request through received email. The current static staging site and existing payment preferences remain available for frontend review. Transfer submission also requires the transfer category to be published in the request language and `privateTransferRequestsEnabled` to be enabled after its terms and operator availability workflow are approved. Unpriced directions and add-ons fail validation on the server.

The GitHub storage job applies the schema to an isolated MariaDB instance and checks that concurrent retries leave one pending request and one notification.

## Customer information and editorial pages

The WordPress export dated 2026-12-06 supplied the source IDs and previous URLs for About, Contact, FAQs, the blog and two travel articles. The Astro pages have independent English and German approval gates. The owner approved both Contact pages on 2026-12-06. About and FAQ copy was adapted for editorial review. The FAQ uses the operator's confirmed cash and manually emailed payment-link process. The English articles use plain-text extracts, and the German drafts use localized editions. Review the travel advice before publication. WordPress scripts, page-builder widgets, customer records and media binaries were excluded from this import.

Public pages, sitemap entries, footer links, language alternates and legacy redirects respect the editorial catalogue in `src/data/editorial/pages.json`. Each locale requires independent approval. An old WordPress URL also requires explicit redirect approval. The production static host needs HTTP redirect rules at cutover.

The dedicated `npm run build:editorial-review` build adds the editorial review routes only. It is for the password-protected staging site. Review starts at `/dev/content/en/index/` or `/dev/content/de/index/`. The normal production build excludes the review routes. Both protected Hostinger indexes returned HTTP 401 without credentials after the preview files were installed.

### Private Hostinger booking staging

The Hostinger Astro preset built the booking server successfully but did not serve
the temporary app with a blank entry setting. With `dist/server/entry.mjs`, its
post-build validation reported `Entry file not found`. Hostinger support confirmed
that Business Web Hosting has no app-wide authentication toggle for Node.js.

Use a separate Node.js Web App on the temporary domain. Use the **Other** preset
with Node 24, npm, root directory `website`, build command
`npm run build:booking-staging`, output directory `dist`, and entry file
`booking-staging.cjs`. The launcher is present in both the source root and build
output. Use this launcher as the only HTTP entry point. Configure the runtime
environment in hPanel with a staging-only username and a strong unique password
as `BOOKING_STAGING_USER` and `BOOKING_STAGING_PASSWORD`, plus
`BOOKING_SITE_ORIGIN` set to the temporary HTTPS origin.

The launcher requires credentials before passing any request to Astro's static
or dynamic handler. It refuses to start without credentials. Verify the hosting
configuration independently after deploy. From an unauthenticated HTTPS session,
check that the homepage, an actual fingerprinted asset, and a POST to
`/api/booking-requests` all return 401, including after an authenticated request.
Confirm authenticated navigation and that a synthetic submission still returns
503 while publication gates are closed. If the host serves files directly around
the launcher, take the staging deployment offline and correct HTTP routing
before adding database or email credentials. Keep production traffic on WordPress
throughout this check.

To verify Hostinger's configured database without opening checkout or writing
a request, set `BOOKING_STAGING_CHECK_DB=1` for the private app and redeploy.
Runtime logs should report `Staging booking database connection and schema verified.`
This check uses the app's MySQL credentials and checks the imported columns. If
the check fails, the staging launcher exits before listening and reports the
database error code without logging connection values. This does not exercise
booking writes or notifications.

Hostinger staging required `BOOKING_DB_HOST=127.0.0.1` for the local MySQL
connection. To verify the booking store on staging, set
`BOOKING_STAGING_CHECK_WRITE=1` and redeploy. Look for
`Staging booking storage insert, replay and rollback verified.` The check
uses a synthetic request inside an InnoDB transaction and verifies rollback.
It neither opens checkout nor delivers email. Remove the flag after verification.

Set `BOOKING_STAGING_CHECK_SMTP=1` for a private staging redeploy to verify the
configured SMTP server and login using the same TLS transport as the booking
worker. Look for `Staging booking SMTP connection and login verified.` in runtime
logs. This check sends no email and leaves checkout disabled.

On 2026-12-07, Hostinger accepted the staging test email and the operator
confirmed two inbox copies. The temporary send guard was scoped to a deployment.
The startup send trigger was removed after the test. The SMTP login check
remains available without sending mail. Checkout-to-worker delivery remains
to be verified separately.

The isolated MariaDB CI job also exercises a synthetic transfer checkout
through the HTTP handler, the booking store, and the notification worker.
Fixture-only approval values stay in memory. The test captures email locally
and checks retry de-duplication, payment timing, the approved directional fare,
and that an SMTP rejection leaves the notification pending for a retry.

On 2026-12-07, private Hostinger staging saved the synthetic EUR 324
Hurghada–Luxor round-trip request and the worker marked the notification
sent (reference `998e66d8-48a7-4e0f-a564-8453a91de3cd`). The operator
confirmed exactly one inbox copy. The temporary test key was removed.
This invoked the worker directly. The recurring Hostinger schedule still
needs verification before customer booking intake is enabled.

Use the notification worker's `--check` option to verify a recurring
staging job can load the deployed environment, query MariaDB, and authenticate
to SMTP. It sends no messages and leaves pending rows untouched. Schedule the
command against the current private release, load its environment with Node's
`--env-file`, and write its timestamped result to a private log.

### Hostinger schedule evidence and launch checks

On 2026-12-07, the private staging Node.js cron job executed automatically
at 15:30 Europe/Berlin. Its output confirmed the read-only MariaDB and SMTP
check at `2026-12-07T14:30:02.723Z`. In hPanel, use the Node.js cron preset,
`cron-check.mjs`, and the five-minute cadence for staging. The preset supplies
the Node 24 binary, private environment file and current release path.
This is evidence of scheduled execution. The separately tested notification
worker still needs to be configured on the customer deployment as part of
cutover.

Keep the legacy site active until the launch release passes these checks:

1. Record approved localized category and experience decisions, including the
   transfer category in each launch language. Preserve unapproved pages and
   redirects behind their current gates.
2. On the agreed launch date, publish the approved EN/DE Terms, Privacy and
   Cancellation documents with that effective date. Regenerate and validate
   the fingerprints before enabling legal submission. Check remaining legal
   documents against the launch publication scope.
3. Configure the production booking database, origin, SMTP and recurring
   worker on the target deployment. Verify the approved redirect map,
   canonical URLs, language alternates, sitemap and rollback path.
4. Switch the domain only as part of the authorized cutover. Verify the two
   homepages, Contact, legal documents, transfer quote, a booking reference
   and one operational notification. Keep the WordPress rollback available.

On 2026-12-07 the owner approved the current Transfers pages in English and
German. The registry enables `/en/transfers/` and `/de/flughafentransfer/`
with reciprocal alternates and sitemap entries. The quote calculator is
available on both pages. Existing booking intake and legal publication gates
still govern customer submissions.

The private transfer checkout can preview the lead guest's contact fields
after a valid quote. Set `PUBLIC_VH_TRANSFER_CONTACT_PREVIEW=1` on private
Hostinger staging only. The preview has no send control or persistence and
uses the same fields as the gated production request flow.

Transfer booking requests require the lead guest's first name, last name,
email address and mobile number. The submission control and server intake
share contact validation. Intake regression coverage rejects omitted, blank
and malformed contact details before storage.

Both transfer forms start with empty route, trip, vehicle, passenger, suitcase
and currency menus. Changing the pickup area clears the destination. Vehicle
capacity constrains the passenger and suitcase choices. Guests enter exact
pickup and drop-off locations and flight numbers for their own itinerary.
