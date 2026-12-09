# Booking staging HTTP boundary

This candidate is based on the deployed staging revision `d9522399`. The current Hostinger deployment is GitHub-connected. Keep this branch separate from `feature/private-booking-staging`, which may trigger automatic deployment on updates. This candidate requires separate authorization before any hosted change.

Anonymous GET and HEAD for `/en/` and `/sitemap.xml` returned 401, private no-store, and noindex/nofollow. Both methods returned 200 for `/favicon.svg`, a representative original image, and `/robots.txt`. The assets advertised seven-day public caching. The favicon GET returned `x-hcdn-cache-status: MISS`; HEAD returned `HIT` with `Age`. The image was a cache hit on both methods. This confirms anonymous delivery through the Hostinger CDN. It leaves open whether the uncached response comes from a static handler, a different origin, or another ingress rule. The robots exception had no cache-status evidence. Hostinger-specific routing remains to be verified.

The candidate uses `.vh-booking-staging` instead of the conventional deployment output `dist`. Do not publish the source `public/` directory, the Astro client directory or the build tree as a static output. An authorized deployment needs a Node-only entry point and every request forwarded through it. If hPanel cannot provide that topology, keep this candidate off that ingress. Do not rely on robots as authentication.

The entrypoint applies private no-store, noindex/nofollow and Authorization variance when the response headers are committed. It clears shared-cache directives, and supplies a disallow-all robots response through the same authentication gate. Astro retains control over allowed application requests, including booking API decisions and existing synthetic fixture gates.

## Authorized staging rehearsal and rollback

1. Confirm the exact hostname, current deployment `01a251b2-68fc-7144-b7ec-3e7868179cf5`, source `d9522399`, and recoverable rollback. At inspection hPanel offered `bdf75166` and `55c21594`. Confirm availability again before an authorized change. Use the [owner credential rotation procedure](https://github.com/Visithurghada/visit-hurghada/blob/ed95aaf/website/docs/engineering/hostinger-staging-isolation.md#owner-run-credential-incident-procedure). Record only variable names and secret-store references. Test replacement credentials and revoke the exposed values.
2. On a separately authorized isolated Node 24 target, configure **Other**, root `website`, build `npm run build:booking-staging`, entry `booking-staging.cjs`, and no static output. Keep the candidate on a separate immutable branch with an isolated fixture database, environment credentials, TLS, and logs. Verify the managed `PORT`. If hPanel cannot provide Node-only routing for the entire URL space, stop before using the candidate on that ingress.
3. Before any authorized move to the existing staging app, record the exact revision and approved maintenance and rollback plan. Bypass caching for the protected staging hostname and clear existing entries where the platform supports it. Keep the Git-connected branch untouched. A future switch needs a separately authorized deployment mechanism that pins the reviewed source. Do not select the live WordPress domain.
4. Run the acceptance matrix through actual provider ingress. Stop on any unexpected public response. Restore the saved app revision and ingress configuration if a check fails. Verify the restored runtime and cache behavior using the replacement credentials. Preserve credential rotation through application rollback.

## Security acceptance matrix

| Surface | Examples | Anonymous GET and HEAD before and after authenticated GET | Authenticated GET and HEAD |
| --- | --- | --- | --- |
| HTML | Root, EN, DE, checkout | 401 and empty body | Existing page status, HEAD has no body |
| Fingerprinted bundles | Actual CSS and JS copied from rendered markup | Same 401, including conditional and query requests | 200 and correct content type |
| Media | Original and optimized images, font where present | Same 401, including an explicit Range request | 200 on standard requests |
| Branding | Both favicon variants | Same 401 | Existing icon status and type |
| Crawl paths | `/robots.txt`, `/sitemap.xml` | Same 401 | Robots body is disallow-all. Sitemap follows existing policy. |
| Booking API | Existing synthetic booking endpoint | Anonymous POST still challenges | Existing synthetic API and operator policy |

Require private no-store, noindex/nofollow and Authorization variance. Test with separate clients and check through an independent connection. An unauthenticated 200, 206, 304 or cached private body fails acceptance. Record edge cache status and Age when present. Compare with a separately authorized direct-origin observation if Hostinger provides one.

Run `npm run test:booking-staging` against the pinned checkout. It covers both launchers, missing and invalid credentials, cold and warmed anonymous GET/HEAD, conditional and range/query probes, authenticated disallow-all robots and the unchanged response from the disabled POST path. Local passage validates the Node boundary. Hosted acceptance remains separate.
