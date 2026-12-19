# Hostinger booking infrastructure probe

This standalone test checks the managed Node 24 listener and read-only access to an isolated local MariaDB schema. Its deployable ZIP contains four files, including the dedicated `server.cjs` entrypoint and the `probe.cjs` handler. The probe serves no booking routes or customer data. Review the [production operations runbook](../../docs/engineering/production-operations.md) for the actual booking service.

From this directory, install with `npm ci`, run `npm run build` and `npm test`, then build a fresh archive with:

```sh
python3 package-probe.py /private/path/visit-hurghada-booking-probe.zip
```

Record the printed SHA-256 with the package. Two packages built from identical input files are byte-identical. Keep this archive separate from the storefront and the booking service.

## Temporary test installation

Use a separately authorized temporary Hostinger Node.js application under the existing plan. Select Node 24, ZIP root, npm, `npm run build`, and `server.cjs`. The LiteSpeed loader owns the listener. Every app response denies indexing and caching. Without a valid probe password, all paths deny access.

Set `VH_PROBE_PASSWORD` to a new 48-character lowercase hexadecimal password in hPanel. The probe uses HTTP Basic username `probe` over the temporary HTTPS hostname. Keep passwords in hPanel. Verify anonymous GET and HEAD requests are denied and check the response headers from outside the hosting network.

For the database check, create a dedicated schema and database user named `vhbookingtest`. A single hosting account prefix such as `u12345_` is accepted. Grant access only to that schema, without grant delegation. Set `VH_PROBE_DB_HOST` to the verified loopback endpoint, `localhost` or `127.0.0.1`, along with `VH_PROBE_DB_NAME`, `VH_PROBE_DB_USER` and `VH_PROBE_DB_PASSWORD`. A non-loopback provider endpoint needs a separately reviewed configuration.

After signing in, use `/` to verify the running Node version and `/_probe/database` to check the engine version, UTC session time, InnoDB transaction support and account grant scope. The JSON omits connection settings and raw grant statements. An authenticated HTTP 503 reports only an allowlisted failing step and safe error code (for example `connection / ACCESS_DENIED` or `grants / GRANT_SCOPE_MISMATCH`); driver messages, SQL, credentials, raw grants and stack traces are never returned. The hosted verifier prints only validated diagnostic values and still fails closed. A failed readiness check keeps the booking deployment gated. Hosted migration compatibility, end-to-end bookings, and recovery require separate checks against isolated data.

## Managed Node.js startup findings

The first isolated Hostinger deployment returned HTTP 503 with “App did not call listen() within 3 seconds.” Its entrypoint waited for `require.main === module`. Revision `f613740288f3d09383308b86ec42c045b8ad8fb9` started on import, then Hostinger reported “Managed PORT is required” from `readConfig` under `/usr/local/lsws/fcgi-bin/lsnode.js:921`. That deployment supplied no usable numeric `PORT` to the process.

Hostinger's deployment guide documents the custom entry file. The upstream LiteSpeed loader wraps `http.Server.listen()` before calling `require(startupFile)`. On the first listen call the wrapper binds its inherited descriptor or provider-managed Unix socket. It does not derive that listener from the application's TCP port argument. [Hostinger Node.js deployment guide](https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/) · [LiteSpeed loader setup](https://github.com/litespeedtech/openlitespeed/blob/5722e945eb26ca73689aaaaa56f4851f0ff405c5/dist/fcgi-bin/lsnode.js#L881-L925) · [LiteSpeed socket handoff](https://github.com/litespeedtech/openlitespeed/blob/5722e945eb26ca73689aaaaa56f4851f0ff405c5/dist/fcgi-bin/lsnode.js#L930-L990)

The replacement calls `listen()` immediately when the LiteSpeed loader and its installed hook are present. Outside that loader the entrypoint still requires a valid numeric `PORT`. Database work remains deferred until an authenticated probe request. Keep **Other → Node.js 24.x → Entry file: server.cjs** in hPanel. Leave the listener settings to Hostinger and keep the existing authentication and database settings.

CI simulates both loader paths. A local check also started the extracted ZIP with the pinned upstream LiteSpeed loader over a Unix socket and an inherited descriptor with `PORT` unset. Both returned 401 to anonymous requests and 200 with valid authentication. This is upstream runtime evidence. Verify the replacement on the authorized temporary Hostinger application before accepting its listener, HTTPS forwarding, or database connectivity.

## Verify the Hostinger edge

Set `VH_PROBE_ORIGIN` to the exact authorized temporary HTTPS origin, without a trailing slash. Hostinger confirmed the loopback database endpoint `127.0.0.1:3306`; enter `127.0.0.1` in the host variable. Hostinger supplies the public HTTPS terminator and owns the LiteSpeed listener. Leave `PORT` unset unless Hostinger assigns it.

From outside Hostinger run `python3 check-hosted-probe.py HOSTNAME`. Enter the probe password at the hidden prompt. The check validates the HTTPS certificate, refuses redirects, exercises valid and absent Authorization and tests warmed private responses with spoofed forwarding claims. The probe derives access solely from valid Authorization. Its authenticated ingress report shows booleans and never reflects the supplied forwarding headers. Missing HTTPS forwarding, contradictory forwarding metadata or surviving spoof markers keep production ingress unverified. A passing result corroborates this edge path; also confirm the forwarding contract and direct listener isolation with Hostinger before configuring the booking application's trusted-client controls.

For the isolated schema, confirm the provider-created database and username before assigning permissions. Scope the user to the test schema, keep remote database access closed, exclude grant delegation and other schemas, and store the password in hPanel. If hPanel prepends an account prefix, both names must retain the `vhbookingtest` suffix. Unescaped wildcards in schema grants fail the probe. Do not import WordPress, production booking records or payment data.


## Custom Hostinger ingress and isolated MariaDB

The isolated custom domain passed Node 24, certificate-validated HTTPS, authentication and cache-protection checks. The hosted ingress test showed that client-supplied forwarding headers can survive the edge. For `booking-probe-test.visit-hurghada.de`, the probe uses its configured HTTPS origin and requires the actual HTTP Host to match it. Shared-secret authentication stays required on every route. The hostname check is a routing constraint. It establishes neither client identity nor the security of a direct upstream connection.

The custom-domain probe ignores all forwarding claims when making decisions. Authenticated requests with forged or missing forwarding claims use the same policy and response, and an alternate HTTP Host is rejected even if the request supplies the expected forwarded host. The external verifier confirms certificate-valid HTTPS, checks the same ingress result with and without spoofed headers, and checks anonymous denial and cache headers after authenticated traffic. The temporary-host verifier retains strict checks for header stripping. Keep any booking-server feature that requires trustworthy client IPs, scheme or proxy identity gated until a separately authenticated or verified ingress is available.

Use `vhbookingctest` (14 characters, the maximum permitted by the Hostinger hPanel database-name field) for **both** the database and user of the custom-domain probe. If Hostinger adds a prefix, enter the same exact provider-assigned full name in both variables. Use a new database password, grant only schema-scoped `SELECT` with no delegation or roles, and leave remote database access disabled. An unescaped wildcard in a schema grant is rejected. The custom hostname cannot select the original `vhbookingtest` schema, and temporary-host probes cannot select `vhbookingctest`. Use a separate probe access password and leave the original app and database untouched. Do not copy production data into either schema.

## HCDN header rewriting and isolated fallback

Hostinger reported that HCDN replaced `Vary: Authorization` with `Vary: Accept-Encoding` on authenticated HTTP 200 responses. The probe now sends both fields on every application response, with `Cache-Control: private, no-store` and `X-Robots-Tag: noindex, nofollow`. The external verifier requires both fields and still rejects a cache hit, a cached age, a missing challenge or an authorization response that does not match the expected status. Exercise the updated probe over the real HTTPS edge before relying on the result.

If the edge still drops either field, the prepared fallback is an independently authorized Node app at the proposed `booking-probe-test.visit-hurghada.de` hostname. This is a separate app and DNS record, with its own test schema, environment variables and TLS certificate. WordPress, the root and `www` records, and the existing storefront preview stay in place.

1. Obtain authorization for the exact hostname, test ZIP and new app. Verify that Hostinger can disable CDN for this one hostname without changing the existing websites. If the toggle affects the whole account, leave it unchanged and use another isolated host.
2. Connect only the dedicated subdomain to the probe app, using the target given by hPanel. Provision its certificate and disable CDN on this host. Confirm that HTTPS reaches the managed Node listener and the host has its own cache and deployment controls.
3. Set `VH_PROBE_ORIGIN=https://booking-probe-test.visit-hurghada.de` on the isolated app. Use the separate probe password and custom database credentials described above. The app and verifier allow the exact named custom origin; the production apex and other custom names are outside the allowlist.
4. Run `python3 check-hosted-probe.py booking-probe-test.visit-hurghada.de`. Repeat from a separate session after the authenticated checks to verify that warmed responses remain private. Capture the sanitized result before using this edge for a subsequent booking-server rehearsal.
