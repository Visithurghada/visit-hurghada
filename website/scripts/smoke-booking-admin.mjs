import migrations from "../database/migration-order.json" with { type: "json" };
import { checkLiveaboard } from "./check-liveaboard.mjs";
import { checkFlexiblePayments } from "./check-flexible-payments.mjs";
import { createSyntheticPayment, getSyntheticPayment, signSyntheticEvent } from "../src/server/synthetic-payments.ts";
import assert from "node:assert/strict";
import { buildCatalogManifest } from "./promote-catalog-release.mjs";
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
import { bookingPdfLocalDate, renderBookingPdf } from "../src/server/booking-pdfs.ts";
import { receiveBookingRequest } from "../src/server/booking-request-intake.ts";
import { createBookingRequestStore } from "../src/server/booking-request-store.ts";
import { getCatalogRate, getCatalogRates } from "../src/server/admin-pricing-catalog.ts";
import { recordRateRevision } from "../src/server/admin-pricing-revisions.ts";
import { reviewBooking } from "../src/server/booking-review.ts";
import { checkoutDependencies } from "../src/lib/checkout-dependencies.ts";
import { calculateCheckout } from "../src/lib/booking-checkout.ts";
import { getReviewedExperiencePrice } from "../src/lib/booking-request.ts";
import { getReviewedTransferPrice, quotePrivateTransfer } from "../src/lib/private-transfers.ts";

assert.equal(process.env.BOOKING_DB_HOST, "127.0.0.1");
assert.equal(process.env.BOOKING_DB_NAME, "booking_ci");
const pool = connectBookingDatabase();
const certDir = await mkdtemp(join(tmpdir(), "vh-admin-test-"));
let server;
let peerServer;
let browser;
async function unusedPort() {
  const socket = createServer().listen(0, "127.0.0.1");
  await once(socket, "listening");
  const { port } = socket.address();
  await new Promise(resolve => socket.close(resolve));
  return port;
}
try {
  for (const migration of [...migrations.files, ...migrations.files]) {
    const sql = await readFile(new URL(`../database/${migration}`, import.meta.url), "utf8");
    for (const statement of sql.split(";").map(value => value.trim()).filter(Boolean)) await pool.query(statement);
  }

  const liveaboard = await pool.getConnection();
  try {
    await liveaboard.beginTransaction();
    await liveaboard.execute("INSERT INTO liveaboard_vessels VALUES (?, ?)", ["fixture-vessel", "Synthetic vessel"]);
    const createDeparture = (id, end) => liveaboard.execute(
      "INSERT INTO liveaboard_departures VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [id, "fixture-vessel", "fixture-product", "2030-07-01", end, '["fixture-port"]', 12, "Synthetic inventory evidence"]
    );
    await assert.rejects(createDeparture("invalid", "2030-07-01"));
    await createDeparture("fixture-departure", "2030-07-08");
    await liveaboard.execute("INSERT INTO liveaboard_departure_cabins VALUES (?, ?, ?, ?)", ["fixture-departure", "fixture-cabin", 6, 2]);
    for (const [type, guests] of [["individual", 1], ["group", 4], ["half-charter", 6], ["full-charter", 12]]) {
      const hold = randomUUID();
      await liveaboard.execute(
        "INSERT INTO liveaboard_inventory_holds VALUES (?, ?, ?, ?, ?, ?, NULL)",
        ["fixture-departure", hold, type, guests, "2030-06-01 12:00:00", "2030-06-01 13:00:00"]
      );
      await liveaboard.execute("INSERT INTO liveaboard_hold_cabins VALUES (?, ?, ?, ?, ?)",
        ["fixture-departure", hold, "fixture-cabin", Math.ceil(guests / 2), guests]);
      await liveaboard.execute("DELETE FROM liveaboard_hold_cabins WHERE hold_id = ?", [hold]);
      await liveaboard.execute("DELETE FROM liveaboard_inventory_holds WHERE hold_id = ?", [hold]);
    }
  } finally {
    await liveaboard.rollback();
    liveaboard.release();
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
  const travelDay = new Date(now.getTime() + 7 * 86400000);
  while (![1, 3].includes(travelDay.getUTCDay())) travelDay.setUTCDate(travelDay.getUTCDate() + 1);
  const day = travelDay.toISOString().slice(0, 10);
  const guest = { firstName: "Synthetic", lastName: "Guest", email: "guest@example.test", phone: "+49 170 1234567" };
  const store = createBookingRequestStore(pool);
  const fixtures = new Map();

  async function seed(product, language, mode = "shared", roundTrip = false) {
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
        experience: { tourId: "3072", mode, date: day, departure: "05:00",
          participants: { adults: 2, children: 0, infants: 0 }, pickupZoneId: "el-gouna", currency: "EUR", extras: [] }
      }
    } : {
      product, language, legal, currency: "EUR", paymentPreference: "cash", customer: guest,
      transfer: { from: "airport", to: "hurghada", trip: roundTrip ? "round-trip" : "one-way", vehicle: "sedan",
        passengers: 2, suitcases: 1,
        outbound: { dateTime: day + "T13:00", pickup: "Airport terminal", dropoff: "Example Hotel", flightNumber: "EX123" },
        ...(roundTrip ? { returning: { dateTime: day + "T19:00", pickup: "Example Hotel", dropoff: "Airport terminal", flightNumber: "EX456" } } : {})
      }
    };
    const key = randomUUID();
    if (product === "experience") {
      submission.reviewedPrice = getReviewedExperiencePrice(calculateCheckout(dependencies.draft, submission.draft.experience, now));
    } else {
      const quote = quotePrivateTransfer(submission.transfer, undefined, now);
      assert.equal(quote.status, "priced");
      submission.reviewedPrice = getReviewedTransferPrice(quote.totalCents, "EUR", quote.totalCents / 100);
    }
    assert.ok(submission.reviewedPrice);
    const stale = { ...submission, reviewedPrice: { ...submission.reviewedPrice, displayTotalMinor: submission.reviewedPrice.displayTotalMinor + 1 } };
    assert.deepEqual(await receiveBookingRequest(dependencies, store, key, stale, now), { status: "quote-changed" });
    const [requests] = await pool.execute("SELECT reference FROM booking_requests WHERE request_key = ?", [key]);
    assert.equal(requests.length, 0);
    const receipt = await receiveBookingRequest(dependencies, store, key, submission, now);
    assert.equal(receipt.status, "pending-approval");
    assert.deepEqual(await receiveBookingRequest(dependencies, store, key, submission, now), receipt);
    assert.deepEqual(await receiveBookingRequest(dependencies, store, key, stale, now), receipt);
    fixtures.set(receipt.reference, key);
    return receipt.reference;
  }

  const experience = await seed("experience", "en");
  const transfer = await seed("transfer", "de");
  const concurrent = await seed("experience", "de");
  const germanExperience = await seed("experience", "de");
  const capacityBookings = await Promise.all(["en", "de", "en"].map(language => seed("experience", language, "private")));
  const aged = await seed("experience", "en");
  assert.equal((await reviewBooking(pool, "approve", aged, {
    operatorId: "reviewer", availabilityConfirmed: true, now: new Date(travelDay.getTime() + 86400000)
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
  const port = await unusedPort();
  const origin = `https://localhost:${port}`;
  const password = randomBytes(24).toString("base64url");
  const accounts = ["viewer", "reviewer", "catalog-editor", "pricing-editor", "availability-editor", "supplier-editor", "administrator"].map(role => {
    const salt = randomBytes(16);
    return { id: role, role, salt: salt.toString("hex"), passwordHash: scryptSync(password, salt, 64).toString("hex") };
  });
  process.env.BOOKING_MANUAL_PAYMENT_REHEARSAL = "1";
  process.env.BOOKING_SYNTHETIC_PAYMENTS_ENABLED = "1";
  process.env.BOOKING_SYNTHETIC_PAYMENT_SECRET = randomBytes(32).toString("hex");
  const serverEnv = { ...process.env, HOST: "127.0.0.1", PORT: String(port), SERVER_CERT_PATH: cert, SERVER_KEY_PATH: key,
      BOOKING_INVENTORY_ENABLED: "1", BOOKING_CATALOG_RELEASES_ENABLED: "1", BOOKING_PRIVATE_REHEARSAL_ENABLED: "1", BOOKING_SUPPLIERS_ENABLED: "1", BOOKING_ADMIN_ENABLED: "1", BOOKING_ADMIN_ORIGIN: origin, BOOKING_CUSTOMER_ORIGIN: origin, BOOKING_CUSTOMER_PORTAL_ENABLED: "1", BOOKING_ADMIN_ACCOUNTS: JSON.stringify(accounts) };
  server = spawn(process.execPath, ["dist/server/entry.mjs"], {
    env: serverEnv,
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

  async function login(context, operator, heading = "Bookings", loginUrl = base) {
    const page = await context.newPage();
    await page.goto(loginUrl);
    await page.getByLabel("Operator ID").fill(operator);
    await page.getByLabel("Password", { exact: true }).fill(password);
    const post = page.waitForResponse(response => response.request().method() === "POST");
    await page.getByRole("button", { name: "Sign in" }).click();
    const response = await post;
    if (response.status() !== 303) {
      const headers = await response.request().allHeaders();
      throw new Error(`Sign-in returned ${response.status()}: ${await response.text()} (Origin: ${headers.origin}; fetch site: ${headers["sec-fetch-site"]})`);
    }
    await page.getByRole("heading", { name: heading, exact: true }).waitFor({ timeout: 5000 });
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
  const portal = origin + "/en/manage-booking/";
  const customerContext = await browser.newContext({ ignoreHTTPSErrors: true });
  const unrelatedContext = await browser.newContext({ ignoreHTTPSErrors: true });
  const portalPost = (context, url, form, requestOrigin = origin) => context.request.post(url, {
    headers: { Origin: requestOrigin }, form, maxRedirects: 0
  });
  const anonymous = await customerContext.request.get(portal + "?reference=" + transfer);
  assert.equal(anonymous.status(), 200);
  assert.doesNotMatch(await anonymous.text(), /Synthetic Guest|Example Hotel/);
  assert.equal((await customerContext.request.get(portal + "?document=confirmation")).status(), 404);
  assert.equal((await portalPost(customerContext, portal, { action: "login", reference: transfer, code: "" })).status(), 401);
  assert.equal((await decision(viewerContext, transfer, { action: "issue-customer-code", csrf: viewerCsrf })).status(), 403);
  const grant = await decision(reviewerContext, transfer, { action: "issue-customer-code", csrf });
  const grantCode = (await grant.text()).match(/id="customer-access-code"[^>]*>([\w-]{43})</)?.[1];
  assert.ok(grantCode);
  assert.equal((await portalPost(unrelatedContext, portal, { action: "login", reference: experience, code: grantCode })).status(), 401);
  const [redemption, concurrentRedemption] = await Promise.all([
    portalPost(customerContext, portal, { action: "login", reference: transfer, code: grantCode }),
    portalPost(unrelatedContext, portal, { action: "login", reference: transfer, code: grantCode })
  ]);
  assert.deepEqual([redemption.status(), concurrentRedemption.status()].sort(), [303, 401]);
  const authorized = redemption.status() === 303 ? customerContext : unrelatedContext;
  const rejectedCustomer = authorized === customerContext ? unrelatedContext : customerContext;
  const customerSession = (await authorized.cookies()).find(cookie => cookie.name === "__Host-vh-customer-booking");
  assert.ok(customerSession?.secure && customerSession.httpOnly && customerSession.sameSite === "Strict");
  assert.equal((await rejectedCustomer.request.get(portal + "?document=confirmation")).status(), 404);
  const customerPage = await authorized.newPage();
  await customerPage.goto(portal + "?reference=" + experience);
  assert.match(await customerPage.locator("main").textContent(), /Example Hotel/);
  assert.ok(!(await customerPage.locator("main").textContent()).includes(experience));
  const confirmationDownload = await authorized.request.get(origin + "/de/buchung-verwalten/?document=confirmation");
  assert.equal(confirmationDownload.status(), 200);
  assert.match(await confirmationDownload.text(), /Privattransfer bestätigt/);
  const customerCsrf = await customerPage.locator("input[name=csrf]").first().inputValue();
  const change = { action: "cancel", csrf: customerCsrf, note: "Synthetic cancellation inquiry" };
  assert.equal((await portalPost(authorized, portal, { ...change, csrf: "invalid" })).status(), 403);
  assert.equal((await portalPost(authorized, portal, change, "https://other.example.test")).status(), 403);
  assert.equal((await portalPost(authorized, portal, change)).status(), 303);
  assert.equal((await portalPost(authorized, portal, change)).status(), 303);
  assert.equal((await viewerContext.request.get(base + "?changes=cancel")).status(), 403);
  assert.equal((await reviewerContext.request.get(base + "?changes=not-a-kind")).status(), 400);
  assert.equal((await reviewerContext.request.get(base + "?changes=all&changes=cancel")).status(), 400);
  const queueUrl = base + "?q=" + transfer + "&changes=cancel";
  const queueResponse = await reviewerContext.request.get(queueUrl);
  assert.equal(queueResponse.status(), 200);
  assert.match(queueResponse.headers()["cache-control"], /no-store/);
  const queueBody = await queueResponse.text();
  assert.match(queueBody, /1 open cancellation/);
  assert.doesNotMatch(queueBody, /Synthetic cancellation inquiry|guest@example\.test|Example Hotel/);
  await reviewer.goto(queueUrl);
  assert.equal(await reviewer.locator(".bookings li").count(), 1);
  assert.match(await reviewer.locator(".bookings li").textContent(), /Oldest request/);
  assert.match(await reviewer.getByRole("link", { name: transfer }).getAttribute("href"), /#customer-change-requests$/);
  await reviewer.goto(base + "?q=" + transfer + "&changes=modify");
  assert.equal(await reviewer.locator(".bookings li").count(), 0);
  await reviewer.goto(queueUrl);
  await reviewer.getByRole("link", { name: transfer }).click();
  assert.equal(await reviewer.getByText("Synthetic cancellation inquiry", { exact: true }).count(), 1);
  const changeId = await reviewer.locator('#customer-change-requests input[name="change"]').inputValue();
  const review = { action: "review-customer-change", csrf, change: changeId };
  assert.equal((await decision(viewerContext, transfer, { ...review, csrf: viewerCsrf })).status(), 403);
  assert.equal((await decision(reviewerContext, experience, review)).status(), 409);
  await reviewer.getByRole("button", { name: "Mark as reviewed" }).click();
  assert.match(await reviewer.locator("#customer-change-requests").textContent(), /Reviewed by reviewer/);
  assert.match(await reviewer.locator(".message").textContent(), /Privattransfer bestätigt/);
  assert.equal((await decision(reviewerContext, transfer, review)).status(), 409);
  await reviewer.goto(queueUrl);
  assert.equal(await reviewer.locator(".bookings li").count(), 0);
  assert.match(await reviewer.locator("main").textContent(), /No matching open customer requests/);
  assert.equal((await decision(reviewerContext, transfer, { action: "revoke-customer-access", csrf })).status(), 303);
  assert.equal((await authorized.request.get(portal + "?document=confirmation")).status(), 404);
  const expiring = await decision(reviewerContext, transfer, { action: "issue-customer-code", csrf });
  const expiredCode = (await expiring.text()).match(/id="customer-access-code"[^>]*>([\w-]{43})</)?.[1];
  assert.ok(expiredCode);
  await pool.execute(`UPDATE customer_booking_access a JOIN booking_requests r USING (request_key)
    SET a.access_expires_at = UTC_TIMESTAMP(3) - INTERVAL 1 SECOND WHERE r.reference = ?`, [transfer]);
  assert.equal((await portalPost(rejectedCustomer, portal, { action: "login", reference: transfer, code: expiredCode })).status(), 401);
  await rejectedCustomer.close();
  await authorized.close();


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
  const products = origin + "/admin/products/";
  assert.equal((await viewerContext.request.get(products)).status(), 403);
  const editorContext = await browser.newContext({ ignoreHTTPSErrors: true });
  editorContext.setDefaultTimeout(7500);
  const editor = await login(editorContext, "catalog-editor", "Products");
  assert.equal((await editorContext.request.get(base + experience + "/")).status(), 403);
  await editor.getByRole("link", { name: "Create product draft" }).click();
  for (const [field, value] of Object.entries({
    "en-title": "Synthetic reef activity",
    "en-description": "English draft for the isolated integration test.",
    "de-title": "Synthetische Riffaktivität",
    "de-description": "Deutscher Entwurf für den isolierten Integrationstest."
  })) await editor.locator(`[name="${field}"]`).fill(value);
  await editor.locator('select[name="status"]').selectOption("review");
  await editor.getByRole("button", { name: "Save revision" }).click();
  assert.match(await editor.getByRole("alert").textContent(), /confirm any move to review/);
  await editor.getByRole("checkbox").check();
  await editor.getByRole("button", { name: "Save revision" }).click();
  await editor.getByRole("status").filter({ hasText: "Saved revision 1" }).waitFor();
  const draftUrl = new URL(editor.url());
  const draftId = draftUrl.pathname.split("/").filter(Boolean).at(-1);
  assert.match(draftId, /^draft-[0-9a-f-]+$/);
  await editor.getByRole("link", { name: "Preview German" }).click();
  assert.match(await editor.locator('article[lang="de"]').textContent(), /Synthetische Riffaktivität/);
  assert.equal((await editorContext.request.get(origin + "/de/aktivitaeten/" + draftId + "/")).status(), 404);

  await editor.getByRole("link", { name: "Edit draft" }).click();
  const productCsrf = await editor.locator(".editor input[name=csrf]").inputValue();
  const productForm = {
    csrf: productCsrf, revision: "1", status: "draft", category: "diving",
    "en-title": "Synthetic revision", "de-title": "Synthetische Revision",
    "en-description": "Test revision copy", "de-description": "Testtext für eine Revision"
  };
  const submitProduct = form => editorContext.request.post(draftUrl.origin + draftUrl.pathname, {
    headers: { Origin: origin }, form, maxRedirects: 0
  });
  assert.equal((await submitProduct({ ...productForm, image: "https://example.test/image.jpg" })).status(), 422);
  assert.equal((await submitProduct({ ...productForm, csrf: "invalid" })).status(), 403);
  const productOutcomes = await Promise.all([submitProduct(productForm), submitProduct(productForm)]);
  assert.deepEqual(productOutcomes.map(result => result.status()).sort(), [303, 409]);
  const [revisions] = await pool.execute(
    "SELECT revision, operator_id FROM admin_product_revisions WHERE product_id = ? ORDER BY revision", [draftId]
  );
  assert.deepEqual(revisions.map(row => [row.revision, row.operator_id]), [[1, "catalog-editor"], [2, "catalog-editor"]]);
  await editor.goto(products + "3072/");
  assert.match(await editor.locator('[name="en-title"]').inputValue(), /Luxor/);
  assert.ok(await editor.locator('select[name="image"] option').count() > 1);
  const snapshot = async () => {
    const [rows] = await pool.execute("SELECT payload FROM booking_requests WHERE reference = ?", [experience]);
    return rows[0].payload;
  };
  const existingQuote = await snapshot();
  const sourceRevision = Number(await editor.locator("input[name=revision]").inputValue());
  await editor.locator('[name="en-description"]').fill("Updated private draft, using synthetic copy.");
  await editor.locator('[name="de-description"]').fill("Aktualisierter privater Entwurf mit Testtext.");
  await editor.getByRole("button", { name: "Save revision" }).click();
  await editor.getByRole("status").filter({ hasText: `Saved revision ${sourceRevision + 1}` }).waitFor();
  assert.equal(new URL(editor.url()).pathname, "/admin/products/3072/");
  assert.deepEqual(await snapshot(), existingQuote);
  await editor.goto(products + `?q=${draftId}&category=diving&status=draft`);
  const matches = editor.getByRole("region", { name: "Saved product drafts" });
  assert.equal(await matches.locator("tbody tr").count(), 1);
  assert.match(await matches.textContent(), /Synthetic revision/);

  for (const width of [360, 1280]) {
    await editor.setViewportSize({ width, height: 900 });
    assert.ok(await editor.locator("html").evaluate(el => el.scrollWidth <= el.clientWidth));
  }

  const pricingRoot = origin + "/admin/pricing/";
  assert.equal((await viewerContext.request.get(pricingRoot)).status(), 403);
  assert.equal((await editorContext.request.get(pricingRoot)).status(), 403);
  assert.ok(getCatalogRates().some(rate => rate.id === "transfer:cairo:hurghada:minivan"));
  assert.ok(getCatalogRates().some(rate => rate.id === "age-extra:11917:mini-egypt-park-admission:child"));
  assert.ok(!getCatalogRates().some(rate => rate.id.startsWith("experience:11911:")));

  const priceContext = await browser.newContext({ ignoreHTTPSErrors: true });
  const approverContext = await browser.newContext({ ignoreHTTPSErrors: true });
  priceContext.setDefaultTimeout(7500);
  approverContext.setDefaultTimeout(7500);
  const pricingEditor = await login(priceContext, "pricing-editor", "Pricing");
  const approver = await login(approverContext, "administrator");
  await approver.goto(base + transfer + "/");
  const manualForm = approver.locator("form").filter({ has: approver.getByRole("button", { name: "Record rehearsal receipt" }) });
  const manualCsrf = await manualForm.locator("input[name=csrf]").inputValue();
  const [manualQuote] = await pool.execute("SELECT payload FROM booking_requests WHERE reference = ?", [transfer]);
  const manualPayload = typeof manualQuote[0].payload === "string" ? JSON.parse(manualQuote[0].payload) : manualQuote[0].payload;
  const manual = { action: "record-manual-payment-rehearsal", csrf: manualCsrf, received: "confirmed",
    amount_eur: (manualPayload.quotation.totalCents / 100).toFixed(2), evidence: "fixture-owner-reconciliation" };
  assert.equal((await decision(reviewerContext, transfer, { ...manual, csrf })).status(), 403);
  assert.equal((await decision(approverContext, aged, manual)).status(), 422);
  assert.equal((await decision(approverContext, transfer, { ...manual, amount_eur: "0.01" })).status(), 422);
  assert.equal((await decision(approverContext, transfer, { ...manual, received: "" })).status(), 422);
  assert.deepEqual((await Promise.all([decision(approverContext, transfer, manual), decision(approverContext, transfer, manual)]))
    .map(response => response.status()), [303, 303]);
  assert.equal((await decision(approverContext, transfer, { ...manual, evidence: "fixture-conflicting-receipt" })).status(), 409);
  await approver.reload();
  assert.match(await approver.locator("main").textContent(), /Reconciled in rehearsal.*fixture-owner-reconciliation.*administrator/s);
  assert.equal(await getSyntheticPayment(pool, transfer), null);
  assert.equal((await priceContext.request.get(base + experience + "/")).status(), 403);
  const rateId = "experience:3072:shared:adultPrice";
  const rateUrl = pricingRoot + encodeURIComponent(rateId) + "/";
  await pricingEditor.getByLabel("Search rates").fill(rateId);
  await pricingEditor.getByRole("button", { name: "Search" }).click();
  await pricingEditor.getByRole("link", { name: "Adult · shared", exact: true }).click();
  assert.equal(await pricingEditor.locator("main h1").textContent(), "Adult · shared");
  const pricingForm = pricingEditor.locator("form").filter({ has: pricingEditor.getByRole("button", { name: "Save price draft" }) });
  const pricingCsrf = await pricingForm.locator("input[name=csrf]").inputValue();
  const fingerprint = await pricingForm.locator("input[name=catalogFingerprint]").inputValue();
  const baseRevision = Number(await pricingForm.locator("input[name=revision]").inputValue());
  const syntheticRate = {
    action: "save", csrf: pricingCsrf, revision: String(baseRevision), catalogFingerprint: fingerprint, currency: "EUR",
    amount_eur: "123.45", effectiveFrom: day, effectiveThrough: day, departureTime: "05:00"
  };
  const submitRate = (context, url, form) => context.request.post(url, {
    headers: { Origin: origin }, form, maxRedirects: 0
  });
  for (const patch of [
    { minorUnits: "12345" }, { amount_eur: "12.345" }, { amount_eur: "-1" }, { amount_eur: "10000000000000" },
    { currency: "USD" }, { effectiveFrom: "2027-02-30" }, { effectiveThrough: "1900-01-01" }, { departureTime: "04:23" }
  ]) {
    assert.equal((await submitRate(priceContext, rateUrl, { ...syntheticRate, ...patch })).status(), 422);
  }
  assert.equal((await submitRate(priceContext, rateUrl, { ...syntheticRate, catalogFingerprint: "stale" })).status(), 409);
  assert.equal((await submitRate(priceContext, rateUrl, { ...syntheticRate, csrf: "invalid" })).status(), 403);
  const saves = await Promise.all([submitRate(priceContext, rateUrl, syntheticRate), submitRate(priceContext, rateUrl, syntheticRate)]);
  assert.deepEqual(saves.map(result => result.status()).sort(), [303, 409]);
  const draftRevision = baseRevision + 1;
  assert.equal((await submitRate(priceContext, rateUrl, {
    action: "approve", csrf: pricingCsrf, revision: String(draftRevision), confirm: "yes"
  })).status(), 403);
  const catalogRate = getCatalogRate(rateId);
  assert.equal(await recordRateRevision(pool, { ...catalogRate, minorUnits: catalogRate.minorUnits + 1 }, draftRevision,
    { type: "approve" }, "administrator"), "catalog-changed");

  await approver.goto(rateUrl);
  assert.match(await approver.locator("main").textContent(), /Change from current catalog/);
  const approvalForm = approver.locator("form").filter({ has: approver.getByRole("button", { name: "Approve revision" }) });
  const approvalCsrf = await approvalForm.locator("input[name=csrf]").inputValue();
  const approval = { action: "approve", csrf: approvalCsrf, revision: String(draftRevision), confirm: "yes" };
  assert.equal((await submitRate(approverContext, rateUrl, { ...approval, confirm: "" })).status(), 422);
  const approvals = await Promise.all([submitRate(approverContext, rateUrl, approval), submitRate(approverContext, rateUrl, approval)]);
  assert.deepEqual(approvals.map(result => result.status()).sort(), [303, 409]);
  await approver.goto(rateUrl);
  assert.match(await approver.locator("main").textContent(), /approved · €123\.45/);
  const [history] = await pool.execute(
    "SELECT status, minor_units, operator_id FROM admin_pricing_revisions WHERE rate_id = ? AND revision > ? ORDER BY revision",
    [rateId, baseRevision]
  );
  assert.deepEqual(history.map(row => [row.status, Number(row.minor_units), row.operator_id]), [
    ["draft", 12345, "pricing-editor"], ["approved", 12345, "administrator"]
  ]);
  assert.deepEqual(await snapshot(), existingQuote);
  const newExperience = await seed("experience", "en");
  const [quoteRows] = await pool.execute("SELECT payload FROM booking_requests WHERE reference = ?", [newExperience]);
  const quote = value => (typeof value === "string" ? JSON.parse(value) : value).quotation.breakdown;
  assert.deepEqual(quote(quoteRows[0].payload), quote(existingQuote));

  const transferRateUrl = pricingRoot + encodeURIComponent("transfer:airport:hurghada:sedan") + "/";
  await pricingEditor.goto(transferRateUrl);
  const transferForm = pricingEditor.locator("form").filter({ has: pricingEditor.getByRole("button", { name: "Save price draft" }) });
  await transferForm.locator("input[name=amount_eur]").fill("14.00");
  await transferForm.locator("input[name=effectiveFrom]").fill(day);
  await transferForm.getByRole("button", { name: "Save price draft" }).click();
  await pricingEditor.getByRole("status").filter({ hasText: "Saved revision" }).waitFor();
  const newTransfer = await seed("transfer", "en");
  const [transferQuotes] = await pool.execute("SELECT payload FROM booking_requests WHERE reference = ?", [newTransfer]);
  const transferPayload = transferQuotes[0].payload;
  assert.equal((typeof transferPayload === "string" ? JSON.parse(transferPayload) : transferPayload).quotation.totalCents, 1200);
  for (const width of [360, 1280]) {
    await pricingEditor.setViewportSize({ width, height: 900 });
    assert.ok(await pricingEditor.locator("html").evaluate(el => el.scrollWidth <= el.clientWidth));
  }

  const calendar = origin + "/admin/availability/";
  const selection = `?view=day&product=3072&mode=private&date=${day}`;
  assert.equal((await viewerContext.request.get(calendar)).status(), 403);
  const inventoryContext = await browser.newContext({ ignoreHTTPSErrors: true });
  assert.equal((await inventoryContext.request.get(calendar, { maxRedirects: 0 })).status(), 303);
  await seed("transfer", "en", "shared", true);
  const inventory = await login(inventoryContext, "availability-editor", "Availability calendar");
  assert.equal((await inventoryContext.request.get(base + experience + "/")).status(), 403);
  await inventory.goto(calendar + selection);
  await inventory.getByText("Manual supplier verification", { exact: true }).first().waitFor();
  const inventoryCsrf = await inventory.locator(".editor input[name=csrf]").inputValue();
  const validEdit = { csrf: inventoryCsrf, action: "capacity", departure: "05:00", revision: "0",
    capacity: "2", minimum_party: "1", cutoff_hours: "0", source: "Synthetic supplier capacity fixture" };
  const writeInventory = (form, context = inventoryContext, requestOrigin = origin) => context.request.post(calendar + selection, {
    headers: { Origin: requestOrigin }, form, maxRedirects: 0
  });
  assert.equal((await writeInventory({ ...validEdit, csrf }, reviewerContext)).status(), 403);
  assert.equal((await writeInventory({ ...validEdit, csrf: "invalid" })).status(), 403);
  assert.equal((await writeInventory(validEdit, inventoryContext, "https://other.example.test")).status(), 403);
  assert.equal((await writeInventory({ ...validEdit, departure: "06:00" })).status(), 422);
  assert.equal((await writeInventory({ ...validEdit, minimum_party: "3" })).status(), 422);
  assert.equal((await writeInventory({ ...validEdit, cutoff_hours: "999" })).status(), 303);
  const approveInventory = reference => decision(reviewerContext, reference, { csrf, action: "approve", availability: "confirmed" });
  assert.match(await (await approveInventory(capacityBookings[0])).text(), /cutoff has passed/);
  assert.equal((await writeInventory({ ...validEdit, revision: "1", capacity: "3", minimum_party: "3" })).status(), 303);
  assert.match(await (await approveInventory(capacityBookings[0])).text(), /smaller than the departure minimum/);
  const competingEdits = await Promise.all([writeInventory({ ...validEdit, revision: "2" }), writeInventory({ ...validEdit, revision: "2" })]);
  assert.deepEqual(competingEdits.map(result => result.status()).sort(), [303, 409]);
  const allocations = await Promise.all(capacityBookings.slice(0, 2).map(approveInventory));
  assert.deepEqual(allocations.map(result => result.status()).sort(), [303, 409]);
  const rejected = allocations.findIndex(response => response.status() === 409);
  assert.match(await allocations[rejected].text(), /too few seats left/);
  assert.equal((await writeInventory({ ...validEdit, revision: "3", capacity: "1" })).status(), 409);
  await inventory.goto(calendar + selection);
  assert.match(await inventory.locator("main").textContent(), /2 allocated · 0 available of 2/);
  assert.match(await inventory.locator("main").textContent(), /2 pending · 1 confirmed/);
  assert.doesNotMatch(await inventory.locator("main").textContent(), /guest@example\.test/);
  assert.equal((await writeInventory({ ...validEdit, revision: "3", action: "block" })).status(), 303);
  assert.match(await (await approveInventory(capacityBookings[2])).text(), /date is blocked/);
  assert.equal((await writeInventory({ ...validEdit, revision: "4", action: "unblock" })).status(), 303);
  assert.equal((await writeInventory({ ...validEdit, revision: "5", action: "manual", return_date: day })).status(), 303);
  assert.equal((await approveInventory(capacityBookings[2])).status(), 303);
  await inventory.goto(calendar + selection);
  assert.match(await inventory.locator("main").textContent(), /Returns /);
  const [inventoryAudit] = await pool.query(
    "SELECT revision, operator_id, change_data FROM admin_availability_audit WHERE product_id = '3072' AND booking_mode = 'private' ORDER BY revision"
  );
  assert.equal(inventoryAudit.length, 6);
  assert.ok(inventoryAudit.every((row, index) => row.revision === index + 1 && row.operator_id === "availability-editor"));
  assert.match(JSON.stringify(inventoryAudit[0].change_data), /Synthetic supplier capacity fixture/);
  for (const [view, width, cards] of [["month", 360, 28], ["week", 768, 7], ["day", 1280, 1]]) {
    await inventory.setViewportSize({ width, height: 900 });
    await inventory.goto(calendar + `?category=transfers&view=${view}&date=${day}`);
    assert.ok(await inventory.locator(".day").count() >= cards);
    assert.match(await inventory.locator("main").textContent(), /Private transfer · Outbound/);
    assert.match(await inventory.locator("main").textContent(), /Private transfer · Return/);
    assert.ok(await inventory.locator("html").evaluate(el => el.scrollWidth <= el.clientWidth));
  }

  const releaseRoot = origin + "/admin/catalog-releases/";
  const activePreview = releaseRoot + "active/";
  assert.equal((await viewerContext.request.get(releaseRoot)).status(), 403);
  assert.equal((await editorContext.request.get(releaseRoot)).status(), 403);
  assert.equal((await approverContext.request.get(activePreview)).status(), 404);
  await editor.goto(products + "3072/");
  await editor.locator("form.editor select[name=status]").selectOption("review");
  await editor.locator('input[name="confirm"]').check();
  await editor.getByRole("button", { name: "Save revision" }).click();
  await editor.getByRole("status").filter({ hasText: `Saved revision ${sourceRevision + 2}` }).waitFor();
  await approver.goto(releaseRoot);
  const releaseCsrf = await approver.locator(".transition input[name=csrf]").inputValue();
  const postRelease = (url, form, requestOrigin = origin) => approverContext.request.post(url, {
    headers: { Origin: requestOrigin, "Content-Type": "application/x-www-form-urlencoded" },
    data: new URLSearchParams({ csrf: releaseCsrf, ...form }).toString(), maxRedirects: 0
  });
  const firstProduct = `3072@${sourceRevision + 2}`;
  const firstRate = `${rateId}@${draftRevision + 1}`;
  const candidate = { action: "create", name: "Synthetic catalog version", product: firstProduct, rate: firstRate };
  assert.equal((await postRelease(releaseRoot, candidate, "https://other.example.test")).status(), 403);
  assert.equal((await postRelease(releaseRoot, { ...candidate, csrf: "invalid" })).status(), 403);
  assert.equal((await postRelease(releaseRoot, { ...candidate, product: `3072@${sourceRevision + 1}` })).status(), 422);
  assert.equal((await postRelease(releaseRoot, { ...candidate, rate: `${rateId}@${draftRevision}` })).status(), 422);
  const createVersion = async form => {
    const response = await postRelease(releaseRoot, { ...candidate, ...form });
    assert.equal(response.status(), 303, await response.text());
    return origin + response.headers()["location"];
  };
  const first = await createVersion({});
  const future = await createVersion({ name: "Synthetic future version" });
  const firstId = new URL(first).pathname.split("/").filter(Boolean).at(-1);
  const action = (url, verb, pointer, options = {}) => postRelease(url, {
    action: verb, pointer: String(pointer), confirm: "yes", ...options
  });
  const schedule = async (version, pointer, timestamp = new Date()) => {
    assert.equal((await action(version, "editorial", pointer)).status(), 303);
    assert.equal((await action(version, "commercial", pointer)).status(), 303);
    assert.equal((await action(version, "scheduled", pointer, { activates_at: timestamp.toISOString().slice(0, 16) })).status(), 303);
  };
  assert.equal((await action(first, "activate", 0)).status(), 409);
  await schedule(future, 0, new Date(Date.now() + 3600000));
  assert.equal((await action(future, "activate", 0)).status(), 409);
  await schedule(first, 0);
  assert.equal((await action(first, "activate", 0)).status(), 303);
  assert.equal((await action(future, "activate", 0)).status(), 409);
  assert.equal((await action(future, "activate", 1)).status(), 409);
  const previewQuote = (version, language) => activePreview + "?" + new URLSearchParams({
    version, language, product: "3072", mode: "shared", date: day, departure: "05:00", adults: "2", pickup: "el-gouna"
  });
  await approver.goto(previewQuote(firstId, "en"));
  assert.match(await approver.locator("article").textContent(), /Updated private draft, using synthetic copy/);
  assert.equal(await approver.getByRole("status").textContent(), "€256.90");
  const download = await approverContext.request.get(activePreview + "?download=1");
  assert.match(download.headers()["content-disposition"], /attachment/);
  const artifact = await download.json();
  assert.equal(artifact.id, firstId);
  assert.equal(artifact.artifact.rates[0].minorUnits, 12345);
  const manifest = await buildCatalogManifest(artifact);
  assert.equal(manifest.id, firstId);
  assert.equal(manifest.rates[0].minorUnits, 12345);
  assert.match(manifest.products["3072"].de.shortDescription, /Testtext/);
  assert.match(artifact.artifact.products[0].draft.locales.de.description, /Testtext/);
  assert.equal((await reviewerContext.request.get(activePreview + "?download=1")).status(), 403);
  await approver.goto(previewQuote(firstId, "de"));
  assert.match(await approver.locator("article").textContent(), /Aktualisierter privater Entwurf mit Testtext/);
  assert.match(await approver.getByRole("status").textContent(), /256,90/);

  const revised = draftRevision + 2;
  const proposal = { currency: "EUR", minorUnits: 15555, effectiveFrom: day, effectiveThrough: day, departureTime: "05:00" };
  assert.equal(await recordRateRevision(pool, catalogRate, revised - 1, { type: "save", proposal }, "pricing-editor"), "saved");
  assert.equal(await recordRateRevision(pool, catalogRate, revised, { type: "approve" }, "administrator"), "saved");
  const secondRate = `${rateId}@${revised + 1}`;
  const overlapForm = new URLSearchParams({ ...candidate, csrf: releaseCsrf });
  overlapForm.append("rate", secondRate);
  const overlap = await approverContext.request.post(releaseRoot, {
    headers: { Origin: origin, "Content-Type": "application/x-www-form-urlencoded" },
    data: overlapForm.toString(), maxRedirects: 0
  });
  assert.equal(overlap.status(), 422);
  assert.match(await overlap.text(), /overlapping effective dates/);
  const second = await createVersion({ name: "Synthetic updated catalog", rate: secondRate });
  const secondId = new URL(second).pathname.split("/").filter(Boolean).at(-1);
  await schedule(second, 1);
  const activations = await Promise.all([action(second, "activate", 1), action(second, "activate", 1)]);
  assert.deepEqual(activations.map(result => result.status()).sort(), [303, 409]);
  assert.equal((await approverContext.request.get(previewQuote(firstId, "en"))).status(), 409);
  await approver.goto(previewQuote(secondId, "en"));
  assert.equal(await approver.getByRole("status").textContent(), "€321.10");
  assert.equal((await action(first, "rollback", 2)).status(), 303);
  await approver.goto(previewQuote(firstId, "en"));
  assert.equal(await approver.getByRole("status").textContent(), "€256.90");
  for (const width of [360, 768, 1280]) {
    await approver.setViewportSize({ width, height: 900 });
    assert.ok(await approver.locator("html").evaluate(el => el.scrollWidth <= el.clientWidth));
  }
  assert.deepEqual(await snapshot(), existingQuote);
  const [releaseHistory] = await pool.execute(
    "SELECT action FROM admin_catalog_release_audit WHERE release_id = ? ORDER BY audit_id", [firstId]);
  assert.deepEqual(releaseHistory.map(row => row.action),
    ["draft", "editorial", "commercial", "scheduled", "activate", "superseded", "rollback"]);

  const suppliers = origin + "/admin/suppliers/";
  const supplierContext = await browser.newContext({ ignoreHTTPSErrors: true });
  assert.equal((await supplierContext.request.get(suppliers, { maxRedirects: 0 })).status(), 303);
  assert.equal((await reviewerContext.request.get(suppliers)).status(), 403);
  const supplierEditor = await login(supplierContext, "supplier-editor", "Suppliers");
  assert.equal((await supplierContext.request.get(base + experience + "/")).status(), 403);
  await supplierEditor.getByRole("link", { name: "Create supplier profile" }).click();
  await supplierEditor.getByLabel("Company name").fill("Synthetic Supplier Cooperative");
  await supplierEditor.getByLabel("Operational contact").fill("Synthetic Operations");
  await supplierEditor.getByLabel("Contact email").fill("operations@example.test");
  await supplierEditor.locator("select[name=status]").selectOption("active");
  await supplierEditor.getByLabel("Availability verification procedure").fill("Confirm the party and departure with the synthetic dispatcher.");
  await supplierEditor.getByLabel("Operational notes").fill("Synthetic fixture only.");
  await supplierEditor.getByRole("button", { name: "Save supplier profile" }).click();
  await supplierEditor.getByRole("status").filter({ hasText: "Supplier change recorded" }).waitFor();
  const supplierUrl = new URL(supplierEditor.url());
  const supplierId = supplierUrl.pathname.split("/").filter(Boolean).at(-1);
  const editSupplier = (context, fields, requestOrigin = origin) => context.request.post(supplierUrl.origin + supplierUrl.pathname, {
    headers: { Origin: requestOrigin }, form: fields, maxRedirects: 0
  });
  const supplierCsrf = await supplierEditor.locator("main input[name=csrf]").first().inputValue();
  const assignment = { csrf: supplierCsrf, action: "assign", revision: "1", product: "3072" };
  assert.equal((await editSupplier(supplierContext, assignment, "https://other.example.test")).status(), 403);
  assert.equal((await editSupplier(supplierContext, { ...assignment, csrf: "invalid" })).status(), 403);
  assert.equal((await editSupplier(supplierContext, { ...assignment, product: "cairo-airport:hurghada" })).status(), 422);
  assert.equal((await editSupplier(supplierContext, { ...assignment, product: "draft-00000000-0000-0000-0000-000000000000" })).status(), 422);
  assert.equal((await editSupplier(supplierContext, { ...assignment, mode: "private", date: day, departure: "08:00" })).status(), 409);
  const assignmentOutcomes = await Promise.all([editSupplier(supplierContext, assignment), editSupplier(supplierContext, assignment)]);
  assert.deepEqual(assignmentOutcomes.map(result => result.status()).sort(), [303, 409]);
  assert.equal((await editSupplier(supplierContext, { ...assignment, revision: "2", mode: "private", date: day, departure: "05:00" })).status(), 303);
  assert.equal((await editSupplier(supplierContext, { ...assignment, revision: "3", product: draftId })).status(), 303);
  const confidential = { action: "cost", revision: "4", key: "3072",
    currency: "EUR", cost_amount: "43.21", basis: "Per synthetic guest", evidence: "SYNTHETIC-COST-REFERENCE", verified: "yes" };
  assert.equal((await editSupplier(supplierContext, { ...confidential, csrf: supplierCsrf })).status(), 403);
  await approver.goto(supplierUrl.href);
  const supplierAdminCsrf = await approver.locator("main input[name=csrf]").first().inputValue();
  assert.equal((await editSupplier(approverContext, { ...confidential, verified: "", csrf: supplierAdminCsrf })).status(), 422);
  assert.equal((await editSupplier(approverContext, { ...confidential, minor_units: "4321", csrf: supplierAdminCsrf })).status(), 422);
  assert.equal((await editSupplier(approverContext, { ...confidential, cost_amount: "43.211", csrf: supplierAdminCsrf })).status(), 422);
  assert.equal((await editSupplier(approverContext, { ...confidential, csrf: supplierAdminCsrf })).status(), 303);
  await approver.goto(supplierUrl.href);
  assert.match(await approver.locator("main").textContent(), /EUR 43\.21.*SYNTHETIC-COST-REFERENCE/s);
  const [[savedCost]] = await pool.execute("SELECT minor_units FROM admin_supplier_costs WHERE supplier_id = ? AND assignment_key = ?", [supplierId, "3072"]);
  assert.equal(Number(savedCost.minor_units), 4321);
  const commercialUrl = origin + "/admin/commercial/?q=3072";
  assert.equal((await supplierContext.request.get(commercialUrl)).status(), 403);
  assert.equal((await reviewerContext.request.get(commercialUrl)).status(), 403);
  assert.equal((await approverContext.request.post(commercialUrl, { headers: { Origin: origin } })).status(), 405);
  const commercial = await approverContext.request.get(commercialUrl);
  assert.equal(commercial.status(), 200);
  assert.match(commercial.headers()["cache-control"], /no-store/);
  const commercialText = await commercial.text();
  assert.match(commercialText, /Synthetic Supplier Cooperative/);
  assert.match(commercialText, /Private simulation only; verified commercial evidence required/);
  assert.match(commercialText, /EUR 43\.21/);
  assert.match(commercialText, /No unambiguous default payment policy/);
  assert.doesNotMatch(commercialText, /SYNTHETIC-COST-REFERENCE|operations@example.test/);
  await approver.goto(commercialUrl);
  assert.equal(await approver.locator('tr[data-product="3072"]').count(), 1);
  assert.equal(await approver.locator('tr[data-product="11911"]').count(), 0);
  await approver.setViewportSize({ width: 360, height: 900 });
  assert.ok(await approver.locator("html").evaluate(el => el.scrollWidth <= el.clientWidth));
  await approver.setViewportSize({ width: 1280, height: 900 });
  await supplierEditor.goto(supplierUrl.href);
  assert.doesNotMatch(await supplierEditor.locator("main").textContent(), /Confidential supplier costs|SYNTHETIC-COST-REFERENCE|4321|43\.21/);
  assert.match(await supplierEditor.locator("main").textContent(), /05:00 · private · Active/);
  assert.equal((await editSupplier(supplierContext, { action: "unassign", csrf: supplierCsrf, key: draftId, revision: "5" })).status(), 303);
  await supplierEditor.goto(suppliers + "?q=Synthetic&status=active");
  assert.equal(await supplierEditor.getByRole("link", { name: "Synthetic Supplier Cooperative" }).count(), 1);
  const [supplierHistory] = await pool.execute(
    "SELECT action FROM admin_supplier_audit WHERE supplier_id = ? ORDER BY revision", [supplierId]);
  assert.deepEqual(supplierHistory.map(row => row.action), ["profile", "assign", "assign", "assign", "cost", "unassign"]);
  for (const width of [360, 768, 1280]) {
    await supplierEditor.setViewportSize({ width, height: 900 });
    await supplierEditor.goto(supplierUrl.href);
    assert.ok(await supplierEditor.locator("html").evaluate(el => el.scrollWidth <= el.clientWidth));
  }
  assert.deepEqual(await snapshot(), existingQuote);

  const [[existingShared]] = await pool.execute(`
    SELECT COUNT(*) AS decisions
    FROM booking_requests r JOIN experience_booking_decisions d USING (request_key)
    WHERE d.decision = 'approved' AND JSON_VALUE(r.payload, '$.draft.experience.tourId') = '3072'
      AND JSON_VALUE(r.payload, '$.draft.experience.mode') = 'shared'
      AND JSON_VALUE(r.payload, '$.draft.experience.date') = ?`, [day]);
  const existingGuests = Number(existingShared.decisions) * 2;
  const sharedCalendar = calendar + selection.replace("mode=private", "mode=shared");
  const sharedCapacity = await inventoryContext.request.post(sharedCalendar, {
    headers: { Origin: origin }, form: { ...validEdit, capacity: String(existingGuests + 2), source: "Synthetic Supplier Cooperative verification" },
    maxRedirects: 0
  });
  assert.equal(sharedCapacity.status(), 303);
  assert.equal((await editSupplier(supplierContext, { ...assignment, revision: "6", mode: "shared", date: day, departure: "05:00" })).status(), 303);

  await approver.goto(previewQuote(firstId, "de"));
  const demo = approver.locator("form").filter({ has: approver.getByRole("button", { name: "Simulate booking with synthetic guest" }) });
  const demoForm = Object.fromEntries(await demo.locator("input").evaluateAll(inputs => inputs.map(input => [input.name, input.value])));
  assert.equal((await postRelease(activePreview, { ...demoForm, csrf: "invalid" })).status(), 403);
  assert.equal((await postRelease(activePreview, { ...demoForm, version: secondId })).status(), 409);
  const receipts = await Promise.all([postRelease(activePreview, demoForm), postRelease(activePreview, demoForm)]);
  assert.deepEqual(receipts.map(result => result.status()), [303, 303]);
  assert.equal(receipts[0].headers()["location"], receipts[1].headers()["location"]);
  const rehearsalDetail = origin + receipts[0].headers()["location"];
  const rehearsalReference = new URL(rehearsalDetail).pathname.split("/").filter(Boolean).at(-1);
  await reviewer.goto(rehearsalDetail);
  assert.match(await reviewer.locator("main").textContent(), /Synthetic rehearsal booking/);
  assert.equal((await decision(reviewerContext, rehearsalReference, { action: "approve", csrf })).status(), 422);
  assert.equal((await approveInventory(rehearsalReference)).status(), 303);
  await reviewer.goto(rehearsalDetail);
  assert.equal(await reviewer.locator(".message").getAttribute("lang"), "de");
  assert.match(await reviewer.locator(".message").textContent(), /Erlebnis bestätigt/);
  assert.match(await reviewer.locator(".message").textContent(), /256,90/);
  await inventory.goto(sharedCalendar);
  assert.match(await inventory.locator("main").textContent(), new RegExp(`${existingGuests + 2} allocated · 0 available`));

  await approver.goto(rehearsalDetail);
  const paymentCsrf = await approver.locator("main input[name=csrf]").first().inputValue();
  const paymentOrder = { action: "request-synthetic-payment", csrf: paymentCsrf,
    deadline: new Date(Date.now() + 86400000).toISOString().slice(0, 16) };
  assert.equal((await decision(reviewerContext, rehearsalReference, { ...paymentOrder, csrf })).status(), 403);
  const issuedPayments = await Promise.all([
    decision(approverContext, rehearsalReference, paymentOrder), decision(approverContext, rehearsalReference, paymentOrder)
  ]);
  assert.deepEqual(issuedPayments.map(item => item.status()), [303, 303]);
  const pending = await getSyntheticPayment(pool, rehearsalReference);
  assert.equal(pending.amount_minor, 25690);
  assert.equal(pending.balanceMinor, 25690);
  const rehearsalCustomer = await browser.newContext({ ignoreHTTPSErrors: true });
  assert.equal((await rehearsalCustomer.request.get(portal + "?pdf=confirmation")).status(), 404);
  const rehearsalGrant = await decision(reviewerContext, rehearsalReference, { action: "issue-customer-code", csrf });
  const rehearsalCode = (await rehearsalGrant.text()).match(/id="customer-access-code"[^>]*>([\w-]{43})</)?.[1];
  assert.ok(rehearsalCode);
  assert.equal((await portalPost(rehearsalCustomer, portal,
    { action: "login", reference: rehearsalReference, code: rehearsalCode })).status(), 303);
  const germanPortal = origin + "/de/buchung-verwalten/";
  const pdfText = async (url, kind, expected) => {
    const response = await rehearsalCustomer.request.get(url + "?pdf=" + kind);
    assert.equal(response.status(), 200);
    assert.equal(response.headers()["content-type"], "application/pdf");
    assert.match(response.headers()["cache-control"], /no-store/);
    const pdf = await response.body();
    assert.equal(pdf.subarray(0, 4).toString(), "%PDF");
    const extracted = execFileSync("pdftotext", ["-", "-"], { input: pdf, encoding: "utf8" });
    assert.match(extracted, expected);
    assert.ok(extracted.includes(rehearsalReference));
    return extracted;
  };
  assert.match(await pdfText(portal, "payment-request", /Payment request/), /256[.]90/);
  assert.equal((await rehearsalCustomer.request.get(portal + "?pdf=receipt")).status(), 404);

  const sendPayment = (event, overrideSignature) => {
    const { raw, signature } = signSyntheticEvent(event);
    return approverContext.request.post(origin + "/api/synthetic-payment-events", {
      data: raw, headers: { "Content-Type": "application/json", "X-VH-Signature": overrideSignature ?? signature }
    });
  };
  const capture = { id: randomUUID(), paymentId: pending.payment_id, kind: "succeeded", currency: "EUR",
    amountMinor: pending.amount_minor, transactionReference: "sim_" + randomUUID() };
  assert.equal((await sendPayment(capture, "0".repeat(64))).status(), 401);
  assert.equal((await sendPayment({ ...capture, amountMinor: 1 })).status(), 422);
  assert.equal(await (await sendPayment({ ...capture, id: randomUUID(), kind: "failed" })).text(), "applied");
  assert.equal((await getSyntheticPayment(pool, rehearsalReference)).status, "failed");
  const duplicatePayments = await Promise.all([sendPayment(capture), sendPayment(capture)]);
  assert.deepEqual((await Promise.all(duplicatePayments.map(item => item.text()))).sort(), ["applied", "duplicate"]);
  assert.equal(await (await sendPayment({ ...capture, id: randomUUID(), kind: "failed" })).text(), "ignored");
  assert.equal((await getSyntheticPayment(pool, rehearsalReference)).balanceMinor, 0);
  const paidConfirmation = await rehearsalCustomer.request.get(germanPortal + "?document=confirmation");
  const confirmationText = await paidConfirmation.text();
  assert.match(confirmationText, /keine Zahlung fällig/);
  assert.doesNotMatch(confirmationText, /in bar|Zahlungslink/);
  await pdfText(portal, "receipt", /Payment receipt/);
  await pdfText(germanPortal, "confirmation", /Buchungsbestätigung/);
  await pdfText(germanPortal, "voucher", /Reisegutschein/);
  const enConfirmation = await pdfText(portal, "confirmation", /Booking confirmation/);
  assert.match(enConfirmation, /256[.]90/);
  assert.ok(enConfirmation.includes(bookingPdfLocalDate(day, "en")));
  for (const [title, continued] of [["Booking confirmation", "continued"], ["Buchungsbestätigung", "Fortsetzung"]]) {
    const longDocument = await renderBookingPdf({ title, continued, watermark: "PRIVATE SIMULATION",
      note: "Synthetic end marker", rows: Array.from({ length: 30 }, (_, index) =>
        ["Synthetic service entry " + index, "Long synthetic service description ä ö ü. ".repeat(12)]) });
    const pages = execFileSync("pdftotext", ["-", "-"], { input: longDocument, encoding: "utf8" }).split("\f").filter(page => page.trim());
    assert.ok(pages.length > 1);
    assert.ok(pages.every(page => page.includes("PRIVATE SIMULATION")));
    assert.ok(pages.slice(1).every(page => page.includes(continued)));
    assert.ok(pages.at(-1).includes("Synthetic end marker"));
  }

  const rehearsalCustomerPage = await rehearsalCustomer.newPage();
  await rehearsalCustomerPage.goto(germanPortal);
  await rehearsalCustomerPage.getByLabel("Details der Anfrage").fill("Synthetic rehearsal modification inquiry");
  await rehearsalCustomerPage.getByRole("button", { name: "Änderung anfragen" }).click();
  await reviewer.goto(rehearsalDetail);
  assert.equal(await reviewer.getByText("Synthetic rehearsal modification inquiry", { exact: true }).count(), 1);
  await reviewer.getByRole("button", { name: "Mark as reviewed" }).click();
  assert.match(await reviewer.locator("main").textContent(), /Reviewed/);
  await rehearsalCustomerPage.getByLabel("Details der Anfrage").fill("Synthetic rehearsal cancellation inquiry");
  await rehearsalCustomerPage.getByRole("button", { name: "Stornierung anfragen" }).click();
  await reviewer.goto(rehearsalDetail);
  assert.equal(await reviewer.getByText("Synthetic rehearsal cancellation inquiry", { exact: true }).count(), 1);
  await reviewer.getByRole("button", { name: "Mark as reviewed" }).click();
  assert.equal(await reviewer.getByRole("button", { name: "Mark as reviewed" }).count(), 0);
  await pool.execute(`UPDATE customer_booking_access a JOIN booking_requests r USING (request_key)
    SET a.session_expires_at = UTC_TIMESTAMP(3) - INTERVAL 1 SECOND WHERE r.reference = ?`, [rehearsalReference]);
  assert.equal((await rehearsalCustomer.request.get(germanPortal + "?pdf=confirmation")).status(), 404);
  await rehearsalCustomer.close();

  assert.equal((await sendPayment({ ...capture, id: randomUUID(), kind: "refunded", amountMinor: capture.amountMinor + 1 })).status(), 422);
  assert.equal(await (await sendPayment({ ...capture, id: randomUUID(), kind: "refunded" })).text(), "applied");
  const finalPayment = await getSyntheticPayment(pool, rehearsalReference);
  assert.equal(finalPayment.status, "refunded");
  assert.equal(finalPayment.refunded_minor, 25690);
  assert.equal(finalPayment.events.length, 4);

  const delayedId = await createSyntheticPayment(pool, transfer, "synthetic fixture", new Date(Date.now() + 1000));
  const delayedPayment = await getSyntheticPayment(pool, transfer);
  await delay(1100);
  assert.equal(await (await sendPayment({ ...capture, id: randomUUID(), paymentId: delayedId,
    amountMinor: delayedPayment.amount_minor, transactionReference: "sim_" + randomUUID() })).text(), "ignored");
  assert.equal((await getSyntheticPayment(pool, transfer)).captured_minor, 0);

  const newDemo = await postRelease(activePreview, { ...demoForm, key: randomUUID(), language: "en" });
  assert.equal(newDemo.status(), 303);
  const waitingReference = newDemo.headers()["location"].split("/").filter(Boolean).at(-1);
  const exhausted = await approveInventory(waitingReference);
  assert.equal(exhausted.status(), 409);
  assert.match(await exhausted.text(), /too few seats left/);
  assert.equal((await action(second, "rollback", 3)).status(), 303);
  const staleRehearsal = await approveInventory(waitingReference);
  assert.equal(staleRehearsal.status(), 409);
  assert.match(await staleRehearsal.text(), /stored quote expired, changed/);
  await reviewer.goto(rehearsalDetail);
  assert.match(await reviewer.locator(".message").textContent(), /256,90/);
  assert.deepEqual(await snapshot(), existingQuote);

  const peerOrigin = `https://localhost:${await unusedPort()}`;
  peerServer = spawn(process.execPath, ["dist/server/entry.mjs"], {
    env: { ...serverEnv, PORT: new URL(peerOrigin).port, BOOKING_CUSTOMER_ORIGIN: peerOrigin, BOOKING_ADMIN_ORIGIN: peerOrigin,
      BOOKING_MANUAL_PAYMENT_REHEARSAL: "0", BOOKING_SYNTHETIC_PAYMENTS_ENABLED: "0", BOOKING_MANUAL_PAYMENTS_ENABLED: "1", BOOKING_FLEXIBLE_PAYMENT_TERMS: "1", BOOKING_PRIVATE_LIVEABOARD_ENABLED: "1" },
    stdio: "inherit"
  });
  const limitedCustomer = await browser.newContext({ ignoreHTTPSErrors: true });
  const peerPortal = peerOrigin + "/en/manage-booking/";
  ready = false;
  for (let attempt = 0; attempt < 50; attempt++) {
    try { ready = (await limitedCustomer.request.get(peerPortal, { timeout: 500 })).ok(); } catch { /* Wait for second instance. */ }
    if (ready) break;
    await delay(100);
  }
  assert.ok(ready, "Second customer portal instance started");
  const [clock] = await pool.query("SELECT MOD(UNIX_TIMESTAMP(), 60) AS seconds");
  if (clock[0].seconds >= 56) await delay((61 - clock[0].seconds) * 1000);
  await pool.query("DELETE FROM customer_login_limits");
  const invalidForm = { action: "login", reference: transfer, code: "" };
  const responses = await Promise.all(Array.from({ length: 16 }, (_, attempt) => attempt % 2
    ? portalPost(limitedCustomer, peerPortal, invalidForm, peerOrigin)
    : portalPost(limitedCustomer, portal, invalidForm)));
  assert.deepEqual(responses.map(response => response.status()).sort(), [...Array(8).fill(401), ...Array(8).fill(429)]);
  await limitedCustomer.close();
  console.log("Customer login rate limit shared across two booking-server processes; expired sessions deny PDF downloads.");

  const manualReferences = await Promise.all([seed("transfer", "en"), seed("transfer", "de")]);
  for (const reference of manualReferences) {
    assert.equal((await decision(reviewerContext, reference, { csrf, action: "approve", availability: "confirmed" })).status(), 303);
  }
  const settlementBase = peerOrigin + "/admin/bookings/";
  const settlementAdmin = await browser.newContext({ ignoreHTTPSErrors: true });
  const settlementReviewer = await browser.newContext({ ignoreHTTPSErrors: true });
  const settlementPage = await login(settlementAdmin, "administrator", "Bookings", settlementBase);
  const readonlyPage = await login(settlementReviewer, "reviewer", "Bookings", settlementBase);
  const [unpaid] = manualReferences;
  await settlementPage.goto(settlementBase + unpaid + "/");
  await readonlyPage.goto(settlementBase + unpaid + "/");
  const paymentForm = settlementPage.locator("form").filter({ has: settlementPage.getByRole("button", { name: "Record verified payment" }) });
  const settlementCsrf = await paymentForm.locator("input[name=csrf]").inputValue();
  const readCsrf = await readonlyPage.locator("input[name=csrf]").first().inputValue();
  const amount_eur = await paymentForm.locator("input[name=amount_eur]").inputValue();
  const form = { csrf: settlementCsrf, action: "record-manual-payment", amount_eur, received: "confirmed", evidence: "ci-ledger-0001" };
  const settle = (reference, override = {}, context = settlementAdmin) => context.request.post(settlementBase + reference + "/", {
    headers: { Origin: peerOrigin }, form: { ...form, ...override }, maxRedirects: 0
  });
  assert.equal((await settle(unpaid, { csrf: readCsrf }, settlementReviewer)).status(), 403);
  assert.equal((await settle(unpaid, { csrf: "invalid" })).status(), 403);
  assert.equal((await decision(approverContext, unpaid, { ...form, csrf: manualCsrf })).status(), 403);
  assert.equal((await settle(aged)).status(), 422);
  assert.equal((await settle(unpaid, { received: "" })).status(), 422);
  assert.equal((await settle(unpaid, { amount_eur: "0.01" })).status(), 422);
  assert.equal((await settle(transfer)).status(), 409);
  const race = await Promise.all(manualReferences.map(reference => settle(reference)));
  assert.deepEqual(race.map(response => response.status()).sort(), [303, 409]);
  const settled = manualReferences[race.findIndex(response => response.status() === 303)];
  const outstanding = manualReferences.find(reference => reference !== settled);
  await settlementPage.goto(settlementBase);
  await settlementPage.getByLabel("Manual payment").selectOption("recorded");
  await settlementPage.getByRole("button", { name: "Filter bookings" }).click();
  assert.equal(await settlementPage.locator(".bookings li").count(), 1);
  assert.match(await settlementPage.locator(".bookings").textContent(), new RegExp(settled));
  const pendingSearch = settlementBase + "?" + new URLSearchParams({ q: outstanding, payment: "unrecorded" });
  await settlementPage.goto(pendingSearch);
  assert.equal(await settlementPage.locator(".bookings li").count(), 1);
  assert.match(await settlementPage.locator(".bookings").textContent(), new RegExp(outstanding));
  assert.equal((await settlementReviewer.request.get(pendingSearch)).status(), 403);
  assert.equal((await settle(settled, { evidence: "CI-LEDGER-0001" })).status(), 303);
  assert.equal((await settle(settled, { evidence: "CI-LEDGER-0002" })).status(), 409);
  assert.equal(await createSyntheticPayment(pool, settled, "synthetic fixture", new Date(Date.now() + 86400000)), null);
  const [ledger] = await pool.query("SELECT amount_minor, currency, evidence_ref, recorded_by FROM booking_manual_payments");
  assert.deepEqual({ ...ledger[0], amount_minor: Number(ledger[0].amount_minor) }, {
    amount_minor: Math.round(Number(amount_eur) * 100), currency: "EUR", evidence_ref: "CI-LEDGER-0001", recorded_by: "administrator"
  });
  assert.equal(ledger.length, 1);
  await settlementPage.goto(settlementBase + settled + "/");
  assert.match(await settlementPage.locator(".message").textContent(), /verified manually|manuell bestätigt/);
  assert.doesNotMatch(await settlementPage.locator(".message").textContent(), /pay in cash|in bar/);
  assert.match(await settlementPage.getByText(/Full payment verified/).textContent(), /CI-LEDGER-0001.*administrator/);

  await settlementPage.getByRole("button", { name: "Issue one-time code" }).click();
  const settlementCode = await settlementPage.locator("#customer-access-code").textContent();
  await pool.query("DELETE FROM customer_login_limits");
  const settlementCustomer = await browser.newContext({ ignoreHTTPSErrors: true });
  assert.equal((await portalPost(settlementCustomer, peerPortal,
    { action: "login", reference: settled, code: settlementCode }, peerOrigin)).status(), 303);
  for (const locale of [peerPortal, peerOrigin + "/de/buchung-verwalten/"]) {
    assert.equal((await settlementCustomer.request.get(locale + "?pdf=invoice-specimen")).status(), 404);
    assert.equal((await settlementCustomer.request.get(locale + "?pdf=payment-request")).status(), 404);
    const receipt = await settlementCustomer.request.get(locale + "?pdf=receipt");
    assert.equal(receipt.status(), 200);
    const receiptText = execFileSync("pdftotext", ["-", "-"], { input: await receipt.body(), encoding: "utf8" });
    assert.match(receiptText.replace(/\s+/g, " "), /Verified manual payment|Bestätigter manueller Zahlungseingang/);
    assert.doesNotMatch(receiptText, /CI-LEDGER-0001|PRIVATE SIMULATION/);
    assert.ok(receiptText.includes(settled));
  }
  await settlementCustomer.close();
  await checkFlexiblePayments({ pool, origin: peerOrigin, admin: settlementPage, reviewer: readonlyPage, browser, seed, supplierId, legacyUnpaid: outstanding });
  await checkLiveaboard({ pool, origin: peerOrigin, admin: settlementPage, reviewer: readonlyPage, browser, supplierId });
  await settlementAdmin.close();
  await settlementReviewer.close();
  console.log("Isolated manual settlement passed: role and CSRF gates, exact amount, cross-booking duplicate race, audit, and bilingual customer receipts.");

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
  console.log("Admin browser and MariaDB checks passed: authorization, CSRF, booking decisions, localized product drafts, pricing approvals, historical quote integrity, revision conflicts, inventory and concurrent allocation, private release activation and rollback, supplier permissions and costs, synthetic booking rehearsal, audit, logout and responsive layout.");
} finally {
  await browser?.close();
  for (const process of [server, peerServer]) if (process && process.exitCode === null && process.signalCode === null) {
    const finished = once(process, "exit");
    process.kill();
    await finished;
  }
  await pool.end();
  await rm(certDir, { recursive: true, force: true });
}
