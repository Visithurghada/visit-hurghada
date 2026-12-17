import migrations from "../database/migration-order.json" with { type: "json" };
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { readFile, mkdtemp } from "node:fs/promises";
import http from "node:http";
import https from "node:https";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { connectBookingDatabase } from "../src/server/booking-database.ts";
import { Readable } from "node:stream";
import { createBookingRequestHandler } from "../src/server/booking-request-http.ts";
import { bookingFixture, fixtureDependencies, fixtureOnly } from "./booking-fixtures.mjs";
import { createBookingRequestStore } from "../src/server/booking-request-store.ts";
import { receiveBookingRequest } from "../src/server/booking-request-intake.ts";

const origin = new URL(process.env.STAGING_ORIGIN);
const suppliedRevision = process.env.STAGING_SOURCE_REVISION ?? "";
const revision = /^[a-f0-9]{40}(?:-dirty)?$/.test(suppliedRevision) ? suppliedRevision : "unverified";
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
for (const migration of migrations.files) {
  const sql = await readFile(new URL(`../database/${migration}`, import.meta.url), "utf8");
  for (const statement of sql.split(";").map(value => value.trim()).filter(Boolean)) await pool.query(statement);
}

const store = createBookingRequestStore(pool);
for (const language of ["en", "de"]) {
  const key = "staging-synthetic-transfer-" + language;
  const [existing] = await pool.execute("SELECT reference FROM booking_requests WHERE request_key = ?", [key]);
  if (existing.length) continue;
  const result = await receiveBookingRequest(fixtureDependencies, store, key, bookingFixture("one-way", language));
  if (result.status !== "pending-approval") throw new Error("Synthetic transfer fixture failed validation");
}

// The private staging proxy accepts fixture customers only. The Astro public intake keeps its own release gates.
const rehearsalCheckout = createBookingRequestHandler(fixtureDependencies, origin.origin, store, () => true, undefined, fixtureOnly);

const salt = randomBytes(16);
const env = { ...process.env, HOST: "127.0.0.1", PORT: "4322", ASTRO_TELEMETRY_DISABLED: "1",
  BOOKING_PRIVATE_LIVEABOARD_ENABLED: "1", BOOKING_ADMIN_ENABLED: "1", BOOKING_ADMIN_ORIGIN: origin.origin, BOOKING_INVENTORY_ENABLED: "1",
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
  response.setHeader("Cache-Control", "private, no-store");
  response.setHeader("Vary", "Authorization");
  response.setHeader("X-Robots-Tag", "noindex, nofollow");
  if (!timingSafeEqual(expected, digest(request.headers.authorization ?? ""))) {
    response.writeHead(401, { "WWW-Authenticate": 'Basic realm="Visit Hurghada private staging"' }).end();
    return;
  }
  response.setHeader("X-Visit-Hurghada-Revision", revision);
  if (request.url === "/_staging/health") {
    try {
      await pool.query("SELECT 1");
      response.writeHead(child.exitCode === null ? 204 : 503).end();
    } catch { response.writeHead(503).end(); }
    return;
  }
  if (request.url === "/_staging/booking-rehearsal") {
    const body = request.method === "GET" || request.method === "HEAD" ? undefined : Readable.toWeb(request);
    try {
      const result = await rehearsalCheckout(new Request(origin.origin + request.url, {
        method: request.method, headers: request.headers, body, duplex: "half"
      }), request.socket.remoteAddress);
      const headers = Object.fromEntries(result.headers);
      response.writeHead(result.status, { ...headers, "cache-control": "private, no-store" }).end(await result.text());
    } catch {
      response.writeHead(400).end();
    }
    return;
  }
  const headers = { ...request.headers, host: origin.host, "x-forwarded-host": origin.host,
    "x-forwarded-proto": "https", "x-forwarded-port": origin.port || "443" };
  for (const name of ["authorization", "forwarded", "x-forwarded-for", "x-real-ip", "connection", "upgrade"]) delete headers[name];
  const upstream = http.request({ hostname: "127.0.0.1", port: 4322, method: request.method, path: request.url, headers }, result => {
    const vary = String(result.headers.vary ?? "").split(",").map(value => value.trim()).filter(Boolean);
    if (!vary.some(name => name === "*" || name.toLowerCase() === "authorization")) vary.push("Authorization");
    response.writeHead(result.statusCode, { ...result.headers, vary: vary.join(", "),
      "cache-control": "private, no-store", "x-robots-tag": "noindex, nofollow" });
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
