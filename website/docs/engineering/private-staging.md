# Private owner staging

The staging stack runs an authenticated HTTPS review site with an isolated MariaDB database. It applies the repository SQL migrations in dependency order and adds one synthetic transfer booking per language. The normal administrator sign-in protects booking and catalog operations. The staging front door requires its own generated credential for every route, including assets and editorial previews.

## GitHub Codespaces

1. On GitHub, open the repository at the branch or commit you want to review. Choose **Code → Codespaces → Create codespace on…** only if you already have permission to use Codespaces and accept any applicable quota or billing. The dev container provides Docker and Compose.
2. Run `./website/staging/staging.sh up` in the Codespace terminal.
3. In the **Ports** tab, confirm that port **4321** has **Private** visibility and uses **HTTP** for its upstream protocol. Codespaces terminates the browser's HTTPS session. Leave all other ports unforwarded. Open the forwarded URL from the tab while signed in to the authorized GitHub account.
4. Sign in at the first prompt as `preview` using `STAGING_ACCESS_PASSWORD` in the Codespace's private `.staging.env` file. At `/admin/bookings/`, sign in as `owner` using `STAGING_ADMIN_PASSWORD`. Keep both credentials out of commits, screenshots and shared chat. Each checkout generates its own secrets.

The launcher derives the exact HTTPS origin from the Codespace name and forwarding domain. Astro receives that fixed origin from the loopback proxy. The application session uses its existing secure, HttpOnly cookie. The MariaDB service and Astro upstream have no forwarded ports.

## Local Docker

From the repository root, run `./website/staging/staging.sh up`. Open **https://localhost:4321/**. This local build generates a self-signed certificate for localhost. Verify that address before accepting the development certificate exception. Use the same two sign-ins as in Codespaces.

Run `./website/staging/staging.sh down` to stop the stack. The named database volume and local credentials persist across restarts. Stop the stack before rotating credentials. If you also change the database password, reinitialize the synthetic volume or rotate its database user before restarting. Docker Compose reports the service healthy after an authenticated probe confirms both the running app and a database connection. For startup failures use `docker compose -p vh-staging --env-file .staging.env -f compose.staging.yml logs`, supplying the same `STAGING_ORIGIN` used for startup.

## Review routes

- English and German homepages at `/en/` and `/de/`.
- Editorial indexes at `/dev/content/en/index/` and `/dev/content/de/index/` for category and individual product previews.
- Experience checkout at `/en/checkout/` and `/de/checkout/`. For private transfers start at `/en/transfers/` or `/de/flughafentransfer/`.
- Booking, product, pricing, availability, supplier, and release pages from the navigation at `/admin/bookings/`.

Use the full storefront for design review of the transfer calculator, trip pages and Featured Experiences. The Phase A build shows transfer information and contact links only. It has a separate route allowlist and leaves booking submission disabled. To capture the full storefront design locally without creating a reservation, run `npm run build:editorial-review` and `EDITORIAL_RELEASE_REVIEW_DIR=/path/to/private/folder node scripts/check-editorial-release-review.mjs` from `website/`. The loopback check covers both homepages, both transfer calculators, the existing legacy Luxor trip and the protected English and German trip previews.

The launcher uses `STAGING_ORIGIN` for the expected browser origin, and the generated `STAGING_DB_PASSWORD`, `STAGING_ACCESS_PASSWORD` and `STAGING_ADMIN_PASSWORD` for isolated database and access control. The staging flags are set inside the container. Every start generates an application account salt, invalidating earlier admin sessions. Public intake, payment and message delivery stay gated. The Codespaces URL depends on the owner's GitHub session and private port access.

A Docker build behind a private package proxy may require its trusted CA. Use Docker BuildKit's `npm_ca` build secret, tag the result `vh-staging-website`, and start the same Compose project with `--no-build` and its normal origin. Keep npm TLS verification enabled.

The private staging GitHub Actions workflow runs Docker Compose and Chromium against the loopback origin. With local Playwright Chromium installed and the stack running, reproduce the browser check from `website/` with `node staging/smoke.mjs`.

## Owner acceptance and synthetic reset

Use the merged `main` or the explicit PR branch you intend to review. After launching the private Codespace, open its Ports view and confirm port 4321 is **Private** before opening the forwarded HTTPS address. GitHub may ask you to authenticate again. The Codespace creator or an authorized invitee must complete this browser step to verify the forwarded URL. Use the two local staging credentials only after the GitHub access check. Copy each credential directly from the protected `.staging.env` editor tab into its prompt, then close the tab. Do not copy it into chat, terminal logs, or review artifacts.

To erase the isolated synthetic database, use `./website/staging/staging.sh reset --synthetic`. This stops the Compose stack and deletes its synthetic database volume. The next `up` applies migrations and creates fresh synthetic bookings. Regular `down` preserves data. Stop or delete the Codespace through GitHub when the review ends, subject to your workspace's retention and billing policy.

To capture private review artifacts, run local Docker staging and install the repository's Playwright Chromium with `npx playwright install chromium` from `website/`. Run `node staging/visual-review.mjs` in the same directory against a fresh synthetic reset. It approves a synthetic fixture, exercises the private customer portal and synthetic payment, and creates a private, ignored `.staging-review/review-*/` folder with screenshots, a Markdown index, and bilingual PDF examples. Keep the folder in private storage. This repository is public, so CI does not upload captures as GitHub artifacts. To generate the same images inside a Codespace, stop the forwarded review stack first and start it in loopback HTTPS mode with `CODESPACES=false ./website/staging/staging.sh up` from the repository root. Capture locally inside the Codespace and stop the stack when finished.
