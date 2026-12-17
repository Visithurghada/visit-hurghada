import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";

export async function checkLiveaboard({ pool, origin, admin, reviewer, browser, supplierId }) {
  const office = origin + "/admin/liveaboard/";
  const details = office + "?departure=fixture-sailing";
  const booking = origin + "/admin/bookings/";
  const portal = origin + "/de/buchung-verwalten/";
  const guest = { first_name: "Synthetic", last_name: "Diver", email: "diver@example.test", phone: "+49 170 1234567" };
  const date = days => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
  const roster = subject => ({ ...guest, key: randomUUID(), departure: "fixture-sailing", type: "individual", category: "shared-deck",
    occupancy: "shared", sharing_group: "women", passengers: subject, extras: "equipment", offer: "fixture-early", language: "de" });
  const post = (context, url, form, csrf, requestOrigin = origin) => context.request.post(url, {
    headers: { Origin: requestOrigin }, form: { csrf, ...form }, maxRedirects: 0
  });
  const anonymous = await browser.newContext({ ignoreHTTPSErrors: true });
  assert.equal((await anonymous.request.get(office, { maxRedirects: 0 })).status(), 303);
  assert.equal((await post(anonymous, office, { action: "hold" }, "")).status(), 403);
  await anonymous.close();
  assert.equal((await admin.goto(office)).status(), 200);
  const csrf = await admin.locator("form input[name=csrf]").first().inputValue();
  const vessel = { action: "vessel", vessel: "fixture-vessel-two", name: "Synthetic Vessel Two", specifications: "Synthetic berth and deck plan for CI." };
  assert.equal((await post(admin, office, vessel, csrf, "https://other.example.test")).status(), 403);
  assert.equal((await post(admin, office, vessel, "invalid")).status(), 403);
  assert.equal((await post(admin, office, vessel, csrf)).status(), 303);
  await reviewer.goto(office);
  const reviewerCsrf = await reviewer.locator("form input[name=csrf]").first().inputValue();
  assert.equal((await post(reviewer, office, vessel, reviewerCsrf)).status(), 403);

  const sailing = {
    id: "fixture-sailing", vessel: vessel.vessel, supplier: supplierId, startsOn: date(30), returnsOn: date(37), boarding: "09:00",
    departurePort: "Synthetic departure port", arrivalPort: "Synthetic arrival port", route: ["Synthetic reef", "Synthetic return"],
    capacity: 4, minimum: 3, holdMinutes: 45, evidence: "Approved synthetic inventory evidence", cancellation: "Fixture cancellation terms for CI.",
    cabins: [
      { id: "upper-a", category: "shared-deck", deck: "Upper", berths: 2, sharing: "compatible" },
      { id: "lower-a", category: "private-deck", deck: "Lower", berths: 2, sharing: "private" }
    ],
    terms: {
      rates: [{ category: "shared-deck", perGuest: 1000, singleSupplement: 200 }, { category: "private-deck", perGuest: 1200, singleSupplement: 200 }],
      fees: [{ id: "fixture-port", label: "Synthetic port fee", minor: 200, perGuest: true }],
      extras: [{ id: "equipment", label: "Synthetic equipment rental", minor: 125, perGuest: true }],
      offers: [{ code: "fixture-early", basisPoints: 500, bookBy: date(15) + "T09:00Z" }]
    }
  };
  const create = (manifest, verified = "yes") => post(admin, office,
    { action: "sailing", verified, manifest: JSON.stringify(manifest) }, csrf);
  assert.equal((await create(sailing, "")).status(), 422);
  assert.equal((await create(sailing)).status(), 303);
  assert.equal((await create({ ...sailing, id: "fixture-overlap" })).status(), 409);
  assert.equal((await admin.goto(details)).status(), 200);
  assert.match(await admin.locator("main").textContent(), /4 guest places/);

  const charter = { ...guest, action: "charter", departure: sailing.id, type: "half-charter", count: "3" };
  assert.equal((await post(admin, details, charter, csrf)).status(), 303);
  assert.equal((await post(admin, details, { ...charter, type: "full-charter" }, csrf)).status(), 303);
  await admin.reload();
  assert.equal(await admin.getByRole("button", { name: "Mark reviewed" }).count(), 2);
  await admin.getByRole("button", { name: "Mark reviewed" }).first().click();
  assert.equal(await admin.getByRole("button", { name: "Mark reviewed" }).count(), 1);
  assert.match(await admin.locator("main").textContent(), /4 guest places/);

  await admin.locator("#liveaboard-reserve [name=category]").selectOption("shared-deck");
  await admin.locator("#liveaboard-reserve [name=occupancy]").selectOption("shared");
  await admin.locator("#liveaboard-reserve [name=sharing_group]").selectOption("women");
  for (const [field, value] of Object.entries({ passengers: "Synthetic First", ...guest, extras: "equipment", offer: "fixture-early" })) {
    await admin.locator(`#liveaboard-reserve [name=${field}]`).fill(value);
  }
  const quotePost = admin.waitForResponse(response => response.request().method() === "POST");
  await admin.getByRole("button", { name: "Review quote" }).click();
  assert.equal((await quotePost).status(), 200, "Shared cabin quote must render for the chosen category");
  await admin.locator("#liveaboard-quote").waitFor({ timeout: 5000 });
  assert.match(await admin.locator("#liveaboard-quote").textContent(), /12[.]75/);
  const firstForm = Object.fromEntries(await admin.locator("#liveaboard-quote input[type=hidden]").evaluateAll(elements =>
    elements.map(field => [field.name, field.value])));
  const hold = (input, total, extra = {}) => post(admin, details,
    { ...input, action: "hold", reviewed_total: String(total), accepted: "yes", ...extra }, csrf);
  assert.equal((await hold(firstForm, 1)).status(), 409);
  assert.equal((await hold({ ...roster("Outside contact"), email: "someone@example.com" }, 1275)).status(), 422);
  assert.equal((await post(admin, details, { action: "pause", departure: sailing.id, evidence: "Synthetic sales pause" }, csrf)).status(), 303);
  assert.equal((await hold(firstForm, 1275)).status(), 409);
  assert.equal((await post(admin, details, { action: "resume", departure: sailing.id, evidence: "Synthetic restart" }, csrf)).status(), 303);
  const first = await hold(firstForm, 1275);
  assert.equal(first.status(), 303);
  const firstLocation = first.headers().location;
  assert.equal((await hold(firstForm, 1275)).headers().location, firstLocation);
  assert.equal((await hold({ ...roster("Synthetic Other"), sharing_group: "men" }, 1275)).status(), 409);
  assert.equal((await hold({ ...roster("Synthetic Wrong Cabin"), cabin: "lower-a" }, 1275)).status(), 409);
  const competing = await Promise.all([roster("Synthetic Second"), roster("Synthetic Third")].map(input => hold(input, 1275)));
  assert.deepEqual(competing.map(response => response.status()).sort(), [303, 409]);
  const secondLocation = competing.find(response => response.status() === 303).headers().location;
  const secondRef = secondLocation.split("/").filter(Boolean).at(-1);
  const group = { ...roster("Synthetic Group One\nSynthetic Group Two"), type: "group", category: "private-deck", occupancy: "private",
    extras: "", offer: "" };
  const groupHold = await hold(group, 2800);
  assert.equal(groupHold.status(), 303);
  const groupReference = groupHold.headers().location.split("/").filter(Boolean).at(-1);
  const amendment = { action: "revise-passengers", departure: sailing.id, reference: groupReference, evidence: "Synthetic name correction" };
  assert.equal((await post(reviewer, details, { ...amendment, passengers: "Synthetic Incomplete" }, reviewerCsrf)).status(), 422);
  assert.equal((await post(reviewer, details, { ...amendment, passengers: "Synthetic Corrected\nSynthetic Group Two" }, reviewerCsrf)).status(), 303);
  assert.match(await (await admin.request.get(details)).text(), /Synthetic Corrected/);
  assert.equal((await hold({ ...roster("Synthetic Extra"), category: "private-deck", occupancy: "private" }, 1525)).status(), 409);

  async function approve(location, overridden = {}) {
    const url = origin + location;
    assert.equal((await reviewer.goto(url)).status(), 200);
    const formCsrf = await reviewer.locator(".decision input[name=csrf]").inputValue();
    const policy = await reviewer.locator(".decision input[name=payment_policy]").inputValue();
    return post(reviewer, url, { action: "approve", availability: "confirmed",
      payment_policy: policy, payment_terms_accepted: "yes", ...overridden }, formCsrf);
  }
  assert.equal((await approve(firstLocation)).status(), 409, "an open sailing cannot be confirmed");
  const confirm = { action: "confirm-sailing", departure: sailing.id, evidence: "Synthetic confirmation count" };
  assert.equal((await post(admin, details, { ...confirm, participants: "2" }, csrf)).status(), 422);
  assert.equal((await post(admin, details, { ...confirm, participants: "4" }, csrf)).status(), 303);

  await pool.execute(`UPDATE liveaboard_inventory_holds h JOIN liveaboard_reservation_links l USING(departure_id,hold_id)
    JOIN booking_requests r USING (request_key) SET h.created_at=UTC_TIMESTAMP(3)-INTERVAL 2 MINUTE,
      h.expires_at=UTC_TIMESTAMP(3)-INTERVAL 1 MINUTE WHERE r.reference=?`, [secondRef]);
  assert.equal((await approve(secondLocation)).status(), 409);
  assert.equal((await hold(roster("Synthetic Replacement"), 1275)).status(), 303);
  assert.equal((await approve(firstLocation, { payment_terms_accepted: "" })).status(), 409);
  assert.equal((await approve(firstLocation)).status(), 303);

  const reference = firstLocation.split("/").filter(Boolean).at(-1);
  const [[terms]] = await pool.execute(`SELECT t.total_minor,t.deposit_minor,l.confirmed_at FROM booking_requests r
    JOIN booking_payment_terms t USING(request_key) JOIN liveaboard_reservation_links l USING(request_key) WHERE r.reference=?`, [reference]);
  assert.equal(Number(terms.total_minor), 1275);
  assert.ok(Number(terms.deposit_minor) > 0 && terms.confirmed_at);
  await pool.execute(`UPDATE liveaboard_inventory_holds h JOIN liveaboard_reservation_links l USING(departure_id,hold_id)
    JOIN booking_requests r USING (request_key) SET h.created_at=UTC_TIMESTAMP(3)-INTERVAL 2 MINUTE,
      h.expires_at=UTC_TIMESTAMP(3)-INTERVAL 1 MINUTE WHERE r.reference=?`, [reference]);
  assert.equal((await hold(roster("Synthetic Oversell Attempt"), 1275)).status(), 409,
    "The original hold deadline must not free a confirmed cabin berth");
  await admin.goto(booking + reference + "/");
  const paymentCsrf = await admin.locator('form:has(button[value="append-payment-event"]) input[name=csrf]').inputValue();
  assert.equal((await post(admin, booking + reference + "/", { action: "append-payment-event", kind: "payment",
    evidence: "CI-BOAT-DEPOSIT", verified: "yes", amount: String(terms.deposit_minor) }, paymentCsrf)).status(), 303);
  await admin.reload();
  await admin.getByRole("button", { name: "Issue one-time code" }).click();
  const code = await admin.locator("#customer-access-code").textContent();
  await pool.query("DELETE FROM customer_login_limits");
  const customer = await browser.newContext({ ignoreHTTPSErrors: true });
  assert.equal((await post(customer, portal, { action: "login", reference, code }, "")).status(), 303);
  const receipt = await customer.request.get(portal + "?pdf=receipt");
  assert.equal(receipt.status(), 200);
  const text = execFileSync("pdftotext", ["-", "-"], { input: await receipt.body(), encoding: "utf8" });
  assert.match(text, /Zahlungsbeleg/);
  assert.match(text, /Synthetic Vessel Two/);
  assert.match(text, /PRIVATE SIMULATION/);
  assert.doesNotMatch(text, /CI-BOAT-DEPOSIT/);
  await customer.close();
  console.log("Private Liveaboard lifecycle passed: verified departures, shared cabins, competing holds, group occupancy, inquiry isolation, expiry, payment terms and receipt.");
}
