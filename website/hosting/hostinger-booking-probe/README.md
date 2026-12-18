# Hostinger booking infrastructure probe

This standalone test checks the managed Node 24 listener and read-only access to an isolated local MariaDB schema. Its deployable ZIP contains four files, including the dedicated `server.cjs` entrypoint and the `probe.cjs` handler. The probe serves no booking routes or customer data. Review the [production operations runbook](../../docs/engineering/production-operations.md) for the actual booking service.

From this directory, install with `npm ci`, run `npm run build` and `npm test`, then build a fresh archive with:

```sh
python3 package-probe.py /private/path/visit-hurghada-booking-probe.zip
```

Record the printed SHA-256 with the package. Two packages built from identical input files are byte-identical. Keep this archive separate from the storefront and the booking service.

## Temporary test installation

Use a separately authorized temporary Hostinger Node.js application under the existing plan. Select Node 24, ZIP root, npm, `npm run build`, and `server.cjs`. Hostinger supplies the managed `PORT`. Every app response denies indexing and caching. Without a valid probe password, all paths deny access.

Set `VH_PROBE_PASSWORD` to a new 48-character lowercase hexadecimal password in hPanel. The probe uses HTTP Basic username `probe` over the temporary HTTPS hostname. Keep passwords in hPanel. Verify anonymous GET and HEAD requests are denied and check the response headers from outside the hosting network.

For the database check, create a dedicated schema and database user named `vhbookingtest`. A single hosting account prefix such as `u12345_` is accepted. Grant access only to that schema, without grant delegation. Set `VH_PROBE_DB_HOST` to the verified loopback endpoint, `localhost` or `127.0.0.1`, along with `VH_PROBE_DB_NAME`, `VH_PROBE_DB_USER` and `VH_PROBE_DB_PASSWORD`. A non-loopback provider endpoint needs a separately reviewed configuration.

After signing in, use `/` to verify the running Node version and `/_probe/database` to check the engine version, UTC session time, InnoDB transaction support and account grant scope. The JSON omits connection settings and raw grant statements. A failed readiness check keeps the booking deployment gated. Hosted migration compatibility, end-to-end bookings, and recovery require separate checks against isolated data.

## Managed Node.js startup findings

The first isolated Hostinger deployment returned HTTP 503 with the runtime message “App did not call listen() within 3 seconds.” In that revision, the entrypoint waited for `require.main === module`. A provider wrapper that loads the entrypoint with `require()` takes a different startup path and never reaches that listener.

The replacement `server.cjs` starts the listener as soon as the provider loads it and requires the numeric managed `PORT`. The app imports the MariaDB driver and opens a connection only during the authenticated database check, keeping startup independent of the database. Keep **Other → Node.js 24.x → Entry file: server.cjs** in hPanel. Keep the existing environment variables and use the exact checked ZIP with its matching `SHA256SUMS`.

CI simulates the managed loader by importing the entrypoint as a module, checking the port and three-second deadline, and exercising anonymous and authenticated HTTP responses. The replacement still needs a Hostinger redeployment followed by direct HTTPS, authorization forwarding, and isolated database checks. Record the deployment result separately from CI evidence.

## Verify the Hostinger edge

Set `VH_PROBE_ORIGIN` to the exact authorized temporary HTTPS origin, without a trailing slash. Hostinger confirmed the loopback database endpoint `127.0.0.1:3306`; enter `127.0.0.1` in the host variable. Hostinger supplies the public HTTPS terminator and `process.env.PORT`. Do not enter a custom listening port.

From outside Hostinger run `python3 check-hosted-probe.py HOSTNAME`. Enter the probe password at the hidden prompt. The check validates the HTTPS certificate, refuses redirects, exercises valid and absent Authorization and tests warmed private responses with spoofed forwarding claims. The probe derives access solely from valid Authorization. Its authenticated ingress report shows booleans and never reflects the supplied forwarding headers. Missing HTTPS forwarding, contradictory forwarding metadata or surviving spoof markers keep production ingress unverified. A passing result corroborates this edge path; also confirm the forwarding contract and direct listener isolation with Hostinger before configuring the booking application's trusted-client controls.

For the isolated schema, confirm the provider-created database and username before assigning permissions. Scope the user to the test schema, keep remote database access closed, exclude grant delegation and other schemas, and store the password in hPanel. If hPanel prepends an account prefix, both names must retain the `vhbookingtest` suffix. Unescaped wildcards in schema grants fail the probe. Do not import WordPress, production booking records or payment data.
