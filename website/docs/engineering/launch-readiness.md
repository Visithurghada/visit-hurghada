# Visit Hurghada launch readiness

| Area | Classification | Evidence or decision needed |
| --- | --- | --- |
| Main integration | Verified engineering baseline | PRs #26–28 merged at 6cd3b93. Astro CI covered regression, TypeScript, storefront and editorial builds, SEO, concurrency, and the authenticated MariaDB browser workflow. Private Compose ran separately on the same main revision. |
| Owner staging | Owner review | Compose and Chromium verified local private access, reset, and authentication. The owner must use an authorized GitHub session and verify port 4321 is Private before opening the forwarded Codespaces URL. |
| Legacy URLs and SEO | Owner and commercial review | Keep the 35-row decision register. Establish identities, analytics and equivalent routes before enabling any redirects. The destination and fitness replacements remain protected. |
| Customer booking portal | Verified in staging, launch approval open | Reviewer-issued expiring codes, separate sessions, manual change queues and isolation checks. Production requires an approved contact-verification procedure and multi-instance ingress rate limits. |
| Payments | Synthetic engineering rehearsal, provider approval open | Signed webhook intake, duplicate detection, reconciliation and refunds were exercised. An approved provider contract, commercial terms and finance controls are required. No approved deposit schedule is in the project data. |
| Booking documents | Private rehearsal, owner review | English and German PDF confirmations, vouchers and synthetic payment documents use approved snapshots and are distributed manually. Review the visual output and approved terms. Product fields absent from stored snapshots remain omitted. |
| Disaster recovery | Verified synthetic exercise, operational approval open | A fresh MariaDB instance restored reservations, prices, capacity, payments and audit state. Git catalog matched byte for byte. Set production storage, retention, recovery targets and operator roles. |
| Liveaboards | Commercial evidence required | Photography and its rights, departure-specific rates, inclusions and charter allocation rules are still required. |
| Legal and release | Legal and production authorization required | Approve localized terms, privacy, cancellation and related publication gates before a launch decision. Confirm DNS, monitoring, production TLS and release rollback ownership. |

The full private rehearsal covers catalog activation and rollback, supplier assignment, duplicate customer submissions, concurrent capacity allocation, approval, failed and successful payment events, duplicate and late events, refunds, bilingual PDFs, customer verification, administrative review and isolated restore. It uses synthetic records and requires the private gates.
