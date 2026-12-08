# Commercial acceptance

## Customer access

The operator may rehearse delivery only with a synthetic guest inside private staging. Open the associated booking, issue the code once, and use it in a separate customer session. Verify that a second redemption fails and that the operator can revoke the session. The code expires after 24 hours and the customer session lasts 30 minutes. Store neither the code nor a redeemed session in support records, logs, screenshots or URLs.

For production, the owner and legal reviewer must approve how staff verify the original booking contact before delivery. The procedure must cover misdirected messages, changed addresses, reissue and revocation, with staff identity and timestamp in the approved audit channel. Delivery uses a verified channel approved for the contact on file. Until those decisions are recorded, customer portal enablement is limited to isolated staging and the test database. There is no email or SMS integration.

Login attempts use MariaDB counters shared by app instances. Each minute allows eight per observed peer and 64 across the service. Counters retain hashes of observed addresses within the active window and are cleared on rollover. The edge must preserve a trustworthy client address or provide a separately approved shared limit by client. The private reverse proxy deliberately strips forwarded client IPs, so all its clients share one peer quota. Production edge configuration and a representative multi-instance load test remain required.

## Payment provider acceptance

The existing synthetic adapter checks the UTF-8 request and signature before normalizing the event. The MariaDB rehearsal checks the verified event against the reservation amount, reference and currency, and confirms transactional updates, replay handling, stale events and refunds. The only configured request model is full payment in EUR minor units. No production provider can be selected in this build.

Before a provider-specific adapter can be scoped, confirm that it can contract with the Egyptian-registered business and accept the target customers and required currencies. Record approved settlement currencies, fees, payout timing, refund and dispute handling, webhook retry and signing guarantees, hosted payment flow, restricted merchant credentials, key rotation and reconciliation exports. Test a real provider only in its approved sandbox. Reuse the normalized event contract and verify exact signature input, event identity, request binding, amount, currency, replay, conflicts, refund limits and timeout behavior. A production adapter also needs a provider namespace and provider-specific transaction and event IDs before it shares the booking ledger.

## Recovery decisions

| Decision | Owner and evidence required |
| --- | --- |
| Backup schedule and RPO | Operations and business owners specify acceptable data loss and choose a schedule that satisfies it. Test backup alerts and the last usable restore point. |
| RTO and restore roles | Operations specifies recovery targets and names primary and backup operators. Rehearse a timed recovery with representative data volumes, runbook, credentials and sign-off. |
| Storage and encryption | Infrastructure and security approve private storage, encryption and key recovery, restricted access, immutable copies where appropriate and integrity checks. |
| Retention and deletion | Legal and operations approve retention, archive expiry, and how deletion obligations apply to backups and recovered data. |
| Catalog and schema compatibility | Engineering pins the exact application release, catalog revision and migration set alongside each database backup and verifies consistency before reopening access. |

The [recovery rehearsal](./recovery-rehearsal.md) records synthetic results. It does not estimate a production recovery duration.
