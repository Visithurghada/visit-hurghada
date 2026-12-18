# Hostinger booking infrastructure probe

This standalone test checks the managed Node 24 listener and read-only access to an isolated local MariaDB schema. Its deployable ZIP contains three files. The probe serves no booking routes or customer data. Review the [production operations runbook](../../docs/engineering/production-operations.md) for the actual booking service.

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
