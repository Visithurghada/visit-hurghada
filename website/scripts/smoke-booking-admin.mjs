import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes, randomUUID, scryptSync } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";
import { connectBookingDatabase } from "../src/server/booking-database.ts";
import { receiveBookingRequest } from "../src/server/booking-request-intake.ts";
import { createBookingRequestStore } from "../src/server/booking-request-store.ts";
import { reviewBooking } from "../src/server/booking-review.ts";
import { checkoutDependencies } from "../src/lib/checkout-dependencies.ts";

assert.equal(process.env.BOOKING_DB_HOST, "127.0.0.1");
assert.equal(process.env.BOOKING_DB_NAME, "booking_ci");
const pool = connectBookingDatabase();
const certDir = await mkdtemp(join(tmpdir(), "vh-admin-test-"));
let server;
let browser;
try {
  for (const migration of ["booking-requests", "transfer-booking-decisions", "booking-admin"]) {
    const sql = await readFile(new URL(`../database/${migration}.sql`, import.meta.url), "utf8");
    for (const statement of sql.split(";").map(value => value.trim()).filter(Boolean)) await pool.query(statement);
  }

  const dependencies = structuredClone({
    draft: checkoutDependencies,
    legalPolicy: checkoutDependencies.checkout.legalAcceptance,
    fingerprints: JSON.parse(await readFile(new URL("../src/data/legal/fingerprints.json", import.meta.url), "utf8"))
  });
  dependencies.draft.checkout.checkoutEnabled = true;
  dependencies.legalPolicy.submissionEnabled = true;
  dependencies.fingerprints.documentsApproved = true;
  const now = new Date();
  const day = new Date(now.getTime() + 7 * 86400000).toISOString().slice(0, 10);
  const guest = { firstName: "Synthetic", lastName: "Guest", email: "guest@example.test", phone: "+49 170 1234567" };
  const store = createBookingRequestStore(pool);
  const fixtures = new Map();

  async function seed(product, language) {
    const legal = {
      language,
      entries: [["terms", "accept"], ["privacy", "acknowledge"], ["cancellation", "display"]].map(([documentId, action]) => {
        const document = dependencies.fingerprints.documents[documentId][language];
        Object.assign(document, { effectiveDate: "2020-01-01", published: true, status: "published" });
        return { ...document, documentId, language, action, confirmed: true };
      })
    };
    const submission = product === "experience" ? {
      product, legal, draft: {
        language, customer: guest, accommodation: { hotelName: "Example Hotel", roomNumber: "" },
        paymentPreference: "cash", termsAccepted: true, privacyAcknowledged: true,
        experience: { tourId: "3072", mode: "shared", date: day, departure: "05:00",
          participants: { adults: 2, children: 0, infants: 0 }, pickupZoneId: "el-gouna", currency: "EUR", extras: [] }
      }
    } : {
      product, language, legal, currency: "EUR", paymentPreference: "cash", customer: guest,
      transfer: { from: "airport", to: "hurghada", trip: "one-way", vehicle: "sedan",
        passengers: 2, suitcases: 1,
        outbound: { dateTime: day + "T13:00", pickup: "Airport terminal", dropoff: "Example Hotel", flightNumber: "EX123" } }
    };
    const key = randomUUID();
    const receipt = await receiveBookingRequest(dependencies, store, key, submission, now);
    assert.equal(receipt.status, "pending-approval");
    assert.deepEqual(await receiveBookingRequest(dependencies, store, key, submission, now), receipt);
    fixtures.set(receipt.reference, key);
    return receipt.reference;
  }

  const experience = await seed("experience", "en");
  const transfer = await seed("transfer", "de");
  const concurrent = await seed("experience", "de");
  const germanExperience = await seed("experience", "de");
  const aged = await seed("experience", "en");
  assert.equal((await reviewBooking(pool, "approve", aged, {
    operatorId: "reviewer", availabilityConfirmed: true, now: new Date(now.getTime() + 8 * 86400000)
  })).status, "quote-no-longer-valid");
  const changed = await seed("experience", "en");
  await pool.execute(
    "UPDATE booking_requests SET payload = JSON_SET(payload, '$.quotation.breakdown.total', ?) WHERE reference = ?",
    [1, changed]
  );
  assert.equal((await reviewBooking(pool, "approve", changed, {
    operatorId: "reviewer", availabilityConfirmed: true, now
  })).status, "quote-no-longer-valid");

  const cert = join(certDir, "cert.pem");
  const key = join(certDir, "key.pem");
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
    "-subj", "/CN=localhost", "-keyout", key, "-out", cert], { stdio: "ignore" });
  const socket = createServer().listen(0, "127.0.0.1");
  await once(socket, "listening");
  const { port } = socket.address();
  await new Promise(resolve => socket.close(resolve));
  const origin = `https://localhost:${port}`;
  const password = randomBytes(24).toString("base64url");
  const accounts = ["viewer", "reviewer"].map(role => {
    const salt = randomBytes(16);
    return { id: role, role, salt: salt.toString("hex"), passwordHash: scryptSync(password, salt, 64).toString("hex") };
  });
  server = spawn(process.execPath, ["dist/server/entry.mjs"], {
    env: { ...process.env, HOST: "127.0.0.1", PORT: String(port), SERVER_CERT_PATH: cert, SERVER_KEY_PATH: key,
      BOOKING_ADMIN_ENABLED: "1", BOOKING_ADMIN_ORIGIN: origin, BOOKING_ADMIN_ACCOUNTS: JSON.stringify(accounts) },
    stdio: "inherit"
  });
  browser = await chromium.launch();
  const reviewerContext = await browser.newContext({ ignoreHTTPSErrors: true });
  reviewerContext.setDefaultTimeout(7500);
  const viewerContext = await browser.newContext({ ignoreHTTPSErrors: true });
  viewerContext.setDefaultTimeout(7500);
  const base = origin + "/admin/bookings/";
  let ready = false;
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      ready = (await reviewerContext.request.get(base, { timeout: 500 })).ok();
      if (ready) break;
    } catch { await delay(100); }
  }
  assert.ok(ready, "Administrator test server started");
  assert.match((await reviewerContext.request.get(base)).headers()["cache-control"], /no-store/);
  assert.match(await (await reviewerContext.request.get(base + experience + "/")).text(), /Operator sign-in/);
  assert.equal((await reviewerContext.request.post(base + experience + "/", {
    headers: { Origin: origin }, form: { action: "approve" }
  })).status(), 403);

  async function login(context, operator) {
    const page = await context.newPage();
    await page.goto(base);
    await page.getByLabel("Operator ID").fill(operator);
    await page.getByLabel("Password", { exact: true }).fill(password);
    const post = page.waitForResponse(response => response.request().method() === "POST");
    await page.getByRole("button", { name: "Sign in" }).click();
    const response = await post;
    if (response.status() !== 303) {
      const headers = await response.request().allHeaders();
      throw new Error(`Sign-in returned ${response.status()}: ${await response.text()} (Origin: ${headers.origin}; fetch site: ${headers["sec-fetch-site"]})`);
    }
    await page.getByRole("heading", { name: "Bookings", exact: true }).waitFor({ timeout: 5000 });
    const cookie = (await context.cookies()).find(item => item.name === "__Host-vh-booking-admin");
    assert.ok(cookie?.secure && cookie.httpOnly && cookie.sameSite === "Strict" && cookie.path === "/");
    return page;
  }

  const reviewer = await login(reviewerContext, "reviewer");
  const viewer = await login(viewerContext, "viewer");
  const viewerCsrf = await viewer.locator("input[name=csrf]").inputValue();
  const decision = (context, reference, form, requestOrigin = origin) => context.request.post(base + reference + "/", {
    headers: { Origin: requestOrigin }, form, maxRedirects: 0
  });
  assert.equal((await decision(viewerContext, experience, { action: "approve", csrf: viewerCsrf, availability: "confirmed" })).status(), 403);

  await reviewer.getByLabel("Booking reference").fill(experience.slice(0, 12));
  await reviewer.getByLabel("Product", { exact: true }).selectOption("experience");
  await reviewer.getByLabel("Status", { exact: true }).selectOption("pending-approval");
  await reviewer.getByRole("button", { name: "Filter bookings" }).click();
  assert.equal(await reviewer.locator(".bookings li").count(), 1);
  assert.doesNotMatch(await reviewer.locator("main").textContent(), /guest@example\.test/);
  await reviewer.getByRole("link", { name: experience }).click();
  assert.match(await reviewer.locator("main").textContent(), /guest@example\.test/);
  const csrf = await reviewer.locator(".decision input[name=csrf]").inputValue();
  assert.equal((await decision(reviewerContext, experience, { action: "approve", csrf: "invalid" })).status(), 403);
  assert.equal((await decision(reviewerContext, experience, { action: "approve", csrf }, "https://other.example.test")).status(), 403);
  assert.equal((await decision(reviewerContext, experience, { action: "approve", csrf })).status(), 422);

  await reviewer.getByRole("checkbox").check();
  await reviewer.getByRole("button", { name: "Approve", exact: true }).click();
  assert.match(await reviewer.locator(".message").textContent(), /Experience confirmed/);
  assert.match(await reviewer.locator("ol").textContent(), /reviewer.*Availability attested/);

  await reviewer.goto(base + transfer + "/");
  await reviewer.getByRole("checkbox").check();
  await reviewer.getByRole("button", { name: "Approve", exact: true }).click();
  assert.equal(await reviewer.locator(".message").getAttribute("lang"), "de");
  assert.match(await reviewer.locator(".message").textContent(), /Privattransfer bestätigt/);

  await reviewer.goto(base + germanExperience + "/");
  await reviewer.getByRole("checkbox").check();
  await reviewer.getByRole("button", { name: "Approve", exact: true }).click();
  assert.equal(await reviewer.locator(".message").getAttribute("lang"), "de");
  assert.match(await reviewer.locator(".message").textContent(), /Erlebnis bestätigt/);

  const outcomes = await Promise.all(["approve", "decline"].map(action => decision(reviewerContext, concurrent, {
    action, csrf, availability: "confirmed"
  })));
  assert.deepEqual(outcomes.map(result => result.status()).sort(), [303, 409]);
  const [audit] = await pool.execute(
    "SELECT operator_id, action, occurred_at FROM booking_admin_audit WHERE request_key = ?", [fixtures.get(concurrent)]
  );
  assert.equal(audit.length, 1);
  assert.equal(audit[0].operator_id, "reviewer");
  assert.ok(audit[0].occurred_at instanceof Date);

  for (const width of [360, 768, 1280]) {
    await reviewer.setViewportSize({ width, height: 900 });
    assert.ok(await reviewer.locator("html").evaluate(el => el.scrollWidth <= el.clientWidth));
  }
  const oldCookie = (await reviewerContext.cookies()).find(item => item.name === "__Host-vh-booking-admin");
  await reviewer.getByRole("button", { name: "Sign out" }).click();
  await reviewer.getByRole("heading", { name: "Operator sign-in" }).waitFor();
  await reviewerContext.addCookies([oldCookie]);
  assert.match(await (await reviewerContext.request.get(base)).text(), /Operator sign-in/);
  await pool.execute("UPDATE booking_admin_sessions SET expires_at = UTC_TIMESTAMP(3) WHERE operator_id = ?", ["viewer"]);
  assert.match(await (await viewerContext.request.get(base)).text(), /Operator sign-in/);
  const failures = [];
  for (let attempt = 0; attempt < 9; attempt++) {
    failures.push((await viewerContext.request.post(base, {
      headers: { Origin: origin }, form: { action: "login", operator: "viewer", password: "incorrect" }
    })).status());
  }
  assert.equal(failures[0], 401);
  assert.equal(failures.at(-1), 429);
  console.log("Admin browser and MariaDB checks passed: authorization, CSRF, concurrent decisions, audit, logout and responsive layout.");
} finally {
  await browser?.close();
  if (server && server.exitCode === null && server.signalCode === null) {
    const finished = once(server, "exit");
    server.kill();
    await finished;
  }
  await pool.end();
  await rm(certDir, { recursive: true, force: true });
}
