# Functional launch handoff — 1 January 2027

Issue #45 requires fresh exact-revision authorization before public release. The functional scope is activities, excursions and directional private transfers. Liveaboard is separate. Owner confirmed on 1 January 2027: manual payment arrangements only at initial launch; online cards and fiscal invoicing remain off. WordPress and all existing applications/databases remain untouched.

Owner will supply approved supplier prices, availability and cancellation/payment terms, plus confirmed airport meeting instructions and emergency contact. No new commercial values are assumed.

## Verified baseline, not production approval

- Hosted private revision `7e69ab8`: eight synthetic bookings, seven staff decisions and thirteen manual payment events matched after rollback; ten tables compared. Provider-reported listener isolation and sampled authenticated EN/DE PDF walkthrough recorded in [issue #45](https://github.com/Visithurghada/visit-hurghada/issues/45).
- PR #64 fixes receipt wording and Egypt-local document timestamps. PR #65 provides an acknowledged customer-change queue. Exact PR #65 revision `9ba3666b97973f5a429b681189b33ab49ea91d90` passed [Astro CI](https://github.com/Visithurghada/visit-hurghada/actions/runs/53153372247), [Hostinger package](https://github.com/Visithurghada/visit-hurghada/actions/runs/53153372214) and [private staging](https://github.com/Visithurghada/visit-hurghada/actions/runs/53153387443). Neither PR has been deployed to the isolated hosted target.
- The private Hostinger wrapper intentionally accepts only isolated staging database identities and Basic Authentication; it is **not a production package**. Do not remove its safeguards or repurpose that database. Production requires its own approved ingress, application, database, credentials and routing architecture. Do not migrate synthetic records.
- Reviewing a customer change does not change the reservation, free capacity or refund money. Approved cancellation and modification execution, capacity reconciliation and finance handling remain launch work; actual terms and settlement rules need business evidence.

## Single private evidence packet

In a clean checkout of the exact full candidate SHA, from website/ with Node 24 and locked dependencies:

```sh
REVISION=$(git rev-parse HEAD)
node --experimental-strip-types scripts/launch-acceptance.mjs prepare "$REVISION" /private/new-launch-review
node --experimental-strip-types scripts/launch-acceptance.mjs check "$REVISION" /private/new-launch-review/launch-evidence.json
```

Choose a **new private directory outside the checkout**. Blank [supplier](launch-templates/supplier-onboarding.csv), [rate](launch-templates/selling-rate-review.csv) and [availability](launch-templates/availability-review.csv) templates are available for the current catalog. Regenerate for the final candidate if the catalog changes. Keep completed files private. The first command generates:

- supplier-onboarding.csv: all ordinary catalog product/route identities and blank evidence fields. Repeat rows for different supplier/date/mode terms. Enter only approved information.
- selling-rate-review.csv: existing catalog rate IDs and prices, clearly reference only (not newly approved selling prices); record actual approved rates and evidence.
- availability-review.csv: product/route rows for dated departure/mode/vehicle capacity or manual confirmation; repeat for each relevant slot.
- launch-evidence.json: exact-SHA evidence register with all twelve approval categories pending. No financial or customer information belongs in the JSON; use restricted evidence references, not secrets.

The check is offline and fails on missing or stale approvals, scope mismatch, private rehearsal target identities, missing cutover window and overt synthetic markers. A structurally complete result does **not** authenticate approvals, establish commercial readiness, verify the existence of an application or authorize deployment. A human must inspect the evidence, compare actual production settings, verify approved supplier data in the admin system, review the final release candidate, and record owner sign-off. Never commit completed private CSV/JSON files, supplier contracts or credentials to Git. New revisions require refreshed exact-revision evidence. Do not paste invented values simply to pass the check.

## Ordered work to release

1. **Engineering:** review the integrated draft stack against current main, resolve any conflicts and produce a single tested immutable release candidate. Build the production-specific hosting package separately from the private rehearsal and verify all gates fail closed. Complete controlled amendments and cancellation/settlement procedures with approved rules.
2. **Commercial:** onboard suppliers and approved rates, availability, cancellation terms and payment policies for launch scope. Reconcile all 45 catalog entries or explicitly approve a narrower scope and adjust the release scope before testing; never treat simulation as actual availability. Obtain airport meeting instructions and emergency contact for vouchers.
3. **Legal and content:** confirm business/legal identity, EN/DE terms and privacy, cancellation, rights to images, publication and legacy URL/SEO decisions. Review current applicable requirements with qualified advisers.
4. **Infrastructure:** choose dedicated production application/database, confirm HTTPS ingress and cache controls, rate limits, credentials and least privilege; capture WordPress redirect/DNS/rollback evidence; verify encrypted backups and a separate restore; name operators.
5. **Acceptance:** deploy only to an authorized private target first; exercise exact candidate for both languages, mobile and desktop, ordinary bookings, approval/decline, shared capacity, manual payment/refund reconciliation, the customer portal and bilingual documents. Verify customer identity handoff and operational changes; validate migration plan and monitoring.
6. **Cutover:** verify all linked evidence, obtain explicit owner approval for exact SHA, hosts, database, scope and UTC window. Keep prior WordPress site and backup intact, use one writer and verify rollback. Online payments and fiscal invoices require separate authorization. Until then retain existing public gates.

See [launch readiness](launch-readiness.md), [commercial acceptance](commercial-acceptance.md), and [production operations](production-operations.md).
