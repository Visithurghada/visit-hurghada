import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { readFile, mkdtemp } from "node:fs/promises";
import http from "node:http";
import https from "node:https";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { connectBookingDatabase } from "../src/server/booking-database.ts";
import { checkoutDependencies } from "../src/lib/checkout-dependencies.ts";
import { createBookingRequestStore } from "../src/server/booking-request-store.ts";
import { receiveBookingRequest } from "../src/server/booking-request-intake.ts";
import { getReviewedTransferPrice, quotePrivateTransfer } from "../src/lib/private-transfers.ts";

const origin = new URL(process.env.STAGING_ORIGIN);
const local = origin.origin === "https://localhost:4321";
const loopbackDatabase = local && process.env.BOOKING_DB_HOST === "127.0.0.1";
if (origin.origin !== process.env.STAGING_ORIGIN ||
  (!local && (origin.protocol !== "https:" || !/^[a-z0-9-]+-4321\.app\.github\.dev$/.test(origin.hostname) || origin.port)) ||
  (!loopbackDatabase && process.env.BOOKING_DB_HOST !== "database") || process.env.BOOKING_DB_NAME !== "booking_preview") {
  throw new Error("Invalid isolated staging configuration");
}
const access = process.env.STAGING_ACCESS_PASSWORD ?? "";
const password = process.env.STAGING_ADMIN_PASSWORD ?? "";
if (![access, password].every(value => /^[a-f0-9]{48}$/.test(value)) || access === password) {
  throw new Error("Separate generated staging passwords are required");
}
const pool = connectBookingDatabase();
for (const migration of ["booking-requests", "transfer-booking-decisions", "booking-admin", "product-drafts", "pricing-revisions",
  "availability", "liveaboard-inventory", "catalog-releases", "suppliers", "customer-portal", "synthetic-payments", "manual-payment-rehearsals"]) {
  const sql = await readFile(new URL(`../database/${migration}.sql`, import.meta.url), "utf8");
  for (const statement of sql.split(";").map(value => value.trim()).filter(Boolean)) await pool.query(statement);
}

const fingerprints = JSON.parse(await readFile(new URL("../src/data/legal/fingerprints.json", import.meta.url), "utf8"));
const fixtures = structuredClone({ draft: checkoutDependencies, legalPolicy: checkoutDependencies.checkout.legalAcceptance, fingerprints });
fixtures.draft.checkout.checkoutEnabled = true;
fixtures.legalPolicy.submissionEnabled = true;
fixtures.fingerprints.documentsApproved = true;
const day = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
const store = createBookingRequestStore(pool);
for (const language of ["en", "de"]) {
  const key = "staging-synthetic-transfer-" + language;
  const [existing] = await pool.execute("SELECT reference FROM booking_requests WHERE request_key = ?", [key]);
  if (existing.length) continue;
  const entries = [["terms", "accept"], ["privacy", "acknowledge"], ["cancellation", "display"]].map(([documentId, action]) => {
    const document = fixtures.fingerprints.documents[documentId][language];
    Object.assign(document, { effectiveDate: "2020-01-01", published: true, status: "published" });
    return { ...document, documentId, language, action, confirmed: true };
  });
  const transfer = { from: "airport", to: "hurghada", trip: "one-way", vehicle: "sedan", passengers: 2, suitcases: 1,
    outbound: { dateTime: day + "T13:00", pickup: "Airport terminal", dropoff: "Example Hotel", flightNumber: "EX123" } };
  const quote = quotePrivateTransfer(transfer);
  if (quote.status !== "priced") throw new Error("Cannot price the synthetic transfer fixture");
  const result = await receiveBookingRequest(fixtures, store, key, {
    product: "transfer", language, legal: { language, entries }, currency: "EUR", paymentPreference: "cash",
    customer: { firstName: "Synthetic", lastName: "Guest", email: "guest@example.test", phone: "+49 170 1234567" },
    transfer, reviewedPrice: getReviewedTransferPrice(quote.totalCents, "EUR", quote.totalCents / 100)
  });
  if (result.status !== "pending-approval") throw new Error("Synthetic transfer fixture failed validation");
}

const salt = randomBytes(16);
const env = { ...process.env, HOST: "127.0.0.1", PORT: "4322", ASTRO_TELEMETRY_DISABLED: "1",
  BOOKING_ADMIN_ENABLED: "1", BOOKING_ADMIN_ORIGIN: origin.origin, BOOKING_INVENTORY_ENABLED: "1",
  BOOKING_MANUAL_PAYMENT_REHEARSAL: "1", BOOKING_SYNTHETIC_PAYMENTS_ENABLED: "1", BOOKING_SYNTHETIC_PAYMENT_SECRET: randomBytes(32).toString("hex"),
  BOOKING_CUSTOMER_PORTAL_ENABLED: "1", BOOKING_CUSTOMER_ORIGIN: origin.origin,
  BOOKING_CATALOG_RELEASES_ENABLED: "1", BOOKING_SUPPLIERS_ENABLED: "1", VH_PRIVATE_STAGING: "1", PUBLIC_VH_EDITORIAL_REVIEW: "1",
  BOOKING_ADMIN_ACCOUNTS: JSON.stringify([{ id: "owner", role: "administrator", salt: salt.toString("hex"),
    passwordHash: scryptSync(password, salt, 64).toString("hex") }]) };
for (const name of ["STAGING_ADMIN_PASSWORD", "STAGING_ACCESS_PASSWORD", "BOOKING_SITE_ORIGIN"]) delete env[name];
execFileSync("npm", ["run", "build:booking-server"], { env, stdio: "inherit" });
const child = spawn(process.execPath, ["dist/server/entry.mjs"], { env, stdio: "inherit" });
let ready = false;
for (let attempts = 0; attempts < 50 && !ready; attempts++) {
  await delay(100);
  if (child.exitCode !== null) break;
  try { ready = (await fetch("http://127.0.0.1:4322/")).ok; } catch { /* Wait for the booking server. */ }
}
if (!ready) {
  child.kill();
  throw new Error("Booking server did not start");
}

const digest = value => createHash("sha256").update(value).digest();
const expected = digest("Basic " + Buffer.from("preview:" + access).toString("base64"));
const forward = async (request, response) => {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Robots-Tag", "noindex, nofollow");
  if (!timingSafeEqual(expected, digest(request.headers.authorization ?? ""))) {
    response.writeHead(401, { "WWW-Authenticate": 'Basic realm="Visit Hurghada private staging"' }).end();
    return;
  }
  if (request.url === "/_staging/health") {
    try {
      await pool.query("SELECT 1");
      response.writeHead(child.exitCode === null ? 204 : 503).end();
    } catch { response.writeHead(503).end(); }
    return;
  }
  const headers = { ...request.headers, host: origin.host, "x-forwarded-host": origin.host,
    "x-forwarded-proto": "https", "x-forwarded-port": origin.port || "443" };
  for (const name of ["authorization", "forwarded", "x-forwarded-for", "x-real-ip", "connection", "upgrade"]) delete headers[name];
  const upstream = http.request({ hostname: "127.0.0.1", port: 4322, method: request.method, path: request.url, headers }, result => {
    response.writeHead(result.statusCode, { ...result.headers, "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" });
    result.pipe(response);
  });
  upstream.on("error", () => response.destroy());
  request.pipe(upstream);
};

let server;
if (local) {
  const directory = await mkdtemp(join(tmpdir(), "vh-staging-"));
  const key = join(directory, "key.pem");
  const cert = join(directory, "cert.pem");
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "7",
    "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost", "-keyout", key, "-out", cert], { stdio: "ignore" });
  server = https.createServer({ key: await readFile(key), cert: await readFile(cert) }, forward);
} else {
  server = http.createServer(forward);
}
server.listen(4321, loopbackDatabase ? "127.0.0.1" : "0.0.0.0");
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => {
  server.close();
  child.kill();
  void pool.end();
});
