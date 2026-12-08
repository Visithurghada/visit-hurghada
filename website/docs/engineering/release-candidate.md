# Private release candidate and go/no-go

## Migration position

The [historical matrix](wordpress-migration-matrix.csv) records 62 observed WordPress sitemap source URLs across 105 matrix rows. Four observed source URLs have Astro public replacements in the historical matrix, 23 have protected previews only, and 35 still need a disposition. The current build verifies eight public matrix pages, including two noindex checkout pages, plus the 15 existing legacy trip pages and the root entry point. Localization remains a publication decision. The [legacy trip register](legacy-trip-decisions.csv) reconciles all 15 WordPress export identities to their proposed bilingual product routes. All 30 localized trip candidates remain blocked. The separate [35-entry register](legacy-url-decisions.csv) remains the source for unresolved non-trip dispositions.

Keep the existing `/trip/` pages while localized equivalents remain protected. Before approving a redirect, confirm intent and commercial parity, publish the specific equivalent, verify its successful response, and approve a single permanent hop to the equivalent locale. Published English and German targets should carry their own canonicals and reciprocal alternates. The retained routes carry no newly introduced canonical, alternate, indexing or redirect signal. The owner approved M.Y. TOPAZ and Orange Bay as the two replacement identities on December 8, 2026. Publication and redirects require separate authorization. See the [commercial direction](owner-commercial-direction.md).

The public build audit rejects unlisted HTML and public editorial routes, protected or unresolved replacement paths, dormant trip routes accidentally activated in the SEO config, contradictory indexing or canonical markers, and unapproved edge rules. The isolated editorial build separately checks the expected language and noindex metadata in all recorded preview documents. No production edge was changed or tested.

## Owner walkthrough

1. In GitHub, open the repository and select the release candidate branch or commit in the archive manifest. Start a private Codespace only if your account has access and you accept its quota and cost. Verify `git rev-parse HEAD` matches the archive manifest before starting.
2. Run `./website/staging/staging.sh up`. In the **Ports** tab confirm `4321` is marked **Private**, uses **HTTP** as its upstream protocol, and is the only forwarded application port. If visibility is public, change it to Private before opening the link.
3. While signed in as the authorized GitHub user, open the forwarded HTTPS URL in the Ports tab. Verify the initial access challenge, open `/en/` and `/de/`, and check `/admin/bookings/` requires its own login. Use the local `.staging.env` viewer and separate passwords as described in the [private staging guide](private-staging.md). Record the commit and whether the authorized browser reached those pages. Local or CI success alone leaves this step pending.
4. Open `/dev/experiences/preview/en/luxor-day-trip/` and `/dev/experiences/preview/de/luxor-tagesausflug/`. Check the experience date and participant controls. Review `/dev/transfers-en/` and `/dev/transfers-de/` with a synthetic Hurghada Airport transfer, and `/en/checkout/` and `/de/checkout/`. Confirm pricing and the publication notice before leaving the preview.
5. In **Bookings**, open a pending **Synthetic Guest** transfer. Review the route, party and quote, attest availability for the fixture and choose **Approve**. Enter a future UTC payment deadline, create a synthetic payment request, then select **Simulate successful payment**. Check the captured amount and event history.
6. On the same booking, issue a one-time code. In a separate private browser window, use the same private staging front-door login, then redeem the reference and code on `/en/manage-booking/`. Review the receipt and confirmation PDF, then open `/de/buchung-verwalten/` to verify the German version. Keep the one-time code out of screenshots and review records. CI uses the same seeded synthetic fixture.
7. Review the [acceptance findings](final-acceptance.md) and the existing owner package across mobile, tablet and desktop. Record approval or requested corrections against the release commit. Stop the environment with `./website/staging/staging.sh down` when done. Reset only disposable synthetic data using the documented `reset --synthetic` command.

### Owner approval checklist

- [ ] Branding, image crops, navigation and booking journey in both languages and at three viewport sizes.
- [ ] Localized copy, media rights and accessibility review, including image alternatives and keyboard use through checkout.
- [ ] Legal notice, terms, privacy, cancellation and related publication approvals in both languages.
- [ ] Commercial prices, inclusions, availability, suppliers, deposits if applicable, and Liveaboard photography, departure-specific rates, inclusions and charter allocation.
- [ ] Individual legacy retentions, localized replacements, redirect decisions and sitemap parity. Review both legacy decision registers.
- [ ] Approved contact verification, production ingress, payment/provider approvals if needed and operational readiness sign-off.

## Go/no-go

| Priority | Release condition |
| --- | --- |
| P0 | **Go for private owner review only.** A signed-in owner still needs to verify the Codespaces URL and sign off on the specific revision. |
| P0 | **No-go for public cutover.** Production authorization, legal and commercial approvals, trusted ingress, operational ownership and recovery decisions, and customer identity delivery are open. Real payments require an approved provider and sandbox acceptance. |
| P1 | The 35 unresolved WordPress decisions and 15 legacy trip dispositions remain proposed. Publish nothing from a preview gate until approved. Keep unresolved legacy handling, hreflang, canonicals, sitemap and redirects unchanged. |
| P1 | Product imagery and rights, exact inclusions, supplier inventory and Liveaboard terms are incomplete. Keep them documented with each product. |
| P2 | Keyboard skip links and the legacy main landmark have regression coverage. Review perceived image quality, price layout and conversion with the owner. Administration remains English-only. |

## Artifacts and rollback

The private manifest records the exact source revision, catalog identity and checksum, migration files and their checksums, and file-level checksums for both builds. A null catalog release ID is an empty promoted Git catalog, with pricing still from the existing repository fallback configuration. It is not approval of a commercial release. Static and booking-server artifacts keep the same source revision. Bookings, payments, customer access and supplier actions remain fenced. Synthetic staging remains a separate assembly from the committed source.

Retain the prior paired app artifacts, schema and database backup, catalog revision, route rules and DNS records. Keep existing WordPress as the rollback origin. Follow the [operations runbook](production-operations.md) and [MariaDB recovery rehearsal](recovery-rehearsal.md), reconcile any bookings created after a restore point, and invalidate restored sessions. An owner review or passing CI does not authorize cutover.
