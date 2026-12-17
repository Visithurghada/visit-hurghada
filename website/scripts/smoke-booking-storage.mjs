import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { connectBookingDatabase } from "../src/server/booking-database.ts";
import { createBookingRequestHandler } from "../src/server/booking-request-http.ts";
import { reviewTransferBooking } from "../src/server/transfer-booking-review.ts";
import { createBookingRequestStore } from "../src/server/booking-request-store.ts";

if (process.env.BOOKING_DB_NAME !== "booking_ci" || process.env.BOOKING_DB_HOST !== "127.0.0.1") {
  throw new Error("Run the booking storage check against the isolated local CI database");
}

const pool = connectBookingDatabase();
const key = randomUUID();
try {
  const schema = await readFile(new URL("../database/booking-requests.sql", import.meta.url), "utf8");
  await pool.query(schema);
  const reviewSchema = await readFile(new URL("../database/transfer-booking-decisions.sql", import.meta.url), "utf8");
  await pool.query(reviewSchema);
  const store = createBookingRequestStore(pool);
  const request = {
    product: "transfer",
    receivedAt: "2030-01-01T10:00:00.000Z",
    draft: { paymentPreference: "cash" },
    quotation: { totalCents: 3000 },
    legalAcceptance: [],
    notification: { recipient: "info@visit-hurghada.de", type: "booking-request-received" }
  };
  const retry = await Promise.all([store(key, request), store(key, request)]);
  assert.deepEqual(retry.map(result => result.status).sort(), ["created", "replayed"]);
  assert.equal(retry[0].reference, retry[1].reference);
  assert.deepEqual(await store(key, {
    ...request, draft: { paymentPreference: "online" }
  }), { status: "conflict" });

  const [rows] = await pool.execute(
    "SELECT payload, notification_sent_at FROM booking_requests WHERE request_key = ?", [key]
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].notification_sent_at, null);
  const payload = typeof rows[0].payload === "string" ? JSON.parse(rows[0].payload) : rows[0].payload;
  assert.deepEqual(payload, request);
  console.log("MySQL stored one request and one pending notification for a concurrent retry.");
  const readData = async path => JSON.parse(await readFile(new URL(`../src/data/${path}`, import.meta.url), "utf8"));
  const checkout = await readData("checkout-config.json");
  const fingerprints = await readData("legal/fingerprints.json");
  // Exercise private, synthetic approval gates without modifying repository configuration.
  checkout.checkoutEnabled = true;
  checkout.legalAcceptance.submissionEnabled = true;
  fingerprints.documentsApproved = true;
  const origin = "http://127.0.0.1";
  const now = new Date("2027-06-01T10:00:00Z");
  const receive = createBookingRequestHandler({
    draft: { checkout }, legalPolicy: checkout.legalAcceptance, fingerprints
  }, origin, store, () => true, () => now);

  async function submitTransfer(language) {
    const legal = {
      language,
      entries: [["terms", "accept"], ["privacy", "acknowledge"], ["cancellation", "display"]]
        .map(([documentId, action]) => {
          const fingerprint = fingerprints.documents[documentId][language];
          Object.assign(fingerprint, { effectiveDate: "2027-01-01", published: true, status: "published" });
          return { ...fingerprint, documentId, language, action, confirmed: true };
        })
    };
    const submission = {
      product: "transfer", language, currency: "EUR", legal,
      reviewedPrice: { currency: "EUR", baseTotalMinor: 32400, displayTotalMinor: 32400 },
      paymentPreference: language === "en" ? "online" : "cash",
      customer: { firstName: "Example", lastName: "Guest", email: "guest@example.test", phone: "+49 170 1234567" },
      transfer: {
        from: "hurghada", to: "luxor", trip: "round-trip", vehicle: "minivan",
        passengers: 4, suitcases: 2, price: 1,
        outbound: { dateTime: "2027-06-07T08:30", pickup: "Example Hotel", dropoff: "Example Museum" },
        returning: { dateTime: "2027-06-07T17:00", pickup: "Example Museum", dropoff: "Example Hotel" }
      }
    };
    const idempotencyKey = randomUUID();
    const post = input => receive(new Request(origin + "/api/booking-requests", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(input)
    }), "fixture");
    const stale = { ...submission, reviewedPrice: { ...submission.reviewedPrice, displayTotalMinor: 32401 } };
    const rejected = await post(stale);
    assert.equal(rejected.status, 409);
    assert.deepEqual(await rejected.json(), { status: "quote-changed" });
    const send = async (input = submission) => {
      const response = await post(input);
      assert.equal(response.status, 200);
      const receipt = await response.json();
      assert.equal(receipt.status, "pending-approval");
      assert.equal(receipt.paymentDueNow, false);
      return receipt.reference;
    };
    const reference = await send();
    assert.equal(await send(stale), reference);
    return reference;
  }

  const english = await submitTransfer("en");
  assert.deepEqual(await reviewTransferBooking(pool, "status", english, { now }), {
    status: "pending-approval", reference: english
  });
  assert.deepEqual(await reviewTransferBooking(pool, "approve", english, { now }), {
    status: "availability-confirmation-required"
  });
  assert.equal((await reviewTransferBooking(pool, "status", english)).status, "pending-approval");
  const approvals = await Promise.all([reviewTransferBooking(pool, "approve", english, { now, availabilityConfirmed: true }),
    reviewTransferBooking(pool, "approve", english, { now, availabilityConfirmed: true })]);
  assert.deepEqual(approvals[0], approvals[1]);
  assert.equal(approvals[0].status, "approved");
  const [recordedApprovals] = await pool.execute(
    "SELECT availability_confirmed FROM transfer_booking_decisions JOIN booking_requests USING (request_key) WHERE reference = ?",
    [english]
  );
  assert.deepEqual(recordedApprovals, [{ availability_confirmed: 1 }]);
  assert.match(approvals[0].customerMessage, /€324\.00/);
  assert.match(approvals[0].customerMessage, /arrange payment details with you separately/);
  assert.doesNotMatch(approvals[0].customerMessage, /guest@example\.test/);
  assert.deepEqual(await reviewTransferBooking(pool, "status", english, { now }), approvals[0]);
  assert.deepEqual(await reviewTransferBooking(pool, "decline", english, { now }), {
    status: "conflict", decision: "approved", reference: english
  });

  const german = await submitTransfer("de");
  assert.deepEqual(await reviewTransferBooking(pool, "approve", german, { now: new Date("2027-06-08T10:00Z"), availabilityConfirmed: true }), {
    status: "quote-no-longer-valid", reference: german
  });
  const germanApproval = await reviewTransferBooking(pool, "approve", german, { now, availabilityConfirmed: true });
  assert.equal(germanApproval.status, "approved");
  assert.match(germanApproval.customerMessage, /324,00\s*€/);
  assert.match(germanApproval.customerMessage, /in bar/);

  const changedFare = await submitTransfer("en");
  await pool.execute(
    "UPDATE booking_requests SET payload = JSON_SET(payload, '$.quotation.totalCents', ?) WHERE reference = ?",
    [30000, changedFare]
  );
  assert.equal((await reviewTransferBooking(pool, "approve", changedFare, { now, availabilityConfirmed: true })).status, "quote-no-longer-valid");
  assert.equal((await reviewTransferBooking(pool, "status", changedFare, { now })).status, "pending-approval");

  const declineReference = await submitTransfer("de");
  const decline = await reviewTransferBooking(pool, "decline", declineReference, { now });
  assert.equal(decline.status, "declined");
  assert.match(decline.customerMessage, /nicht bestätigen/);
  assert.deepEqual(await reviewTransferBooking(pool, "decline", declineReference, { now }), decline);
  const disputed = await submitTransfer("en");
  const competingDecisions = await Promise.all([
    reviewTransferBooking(pool, "approve", disputed, { now, availabilityConfirmed: true }),
    reviewTransferBooking(pool, "decline", disputed, { now })
  ]);
  const winner = competingDecisions.find(result => result.status !== "conflict");
  assert.ok(winner?.status === "approved" || winner?.status === "declined");
  assert.equal(competingDecisions.filter(result => result.status === "conflict").length, 1);
  assert.deepEqual(await reviewTransferBooking(pool, "status", disputed, { now }), winner);
  assert.equal((await reviewTransferBooking(pool, "status", randomUUID(), { now })).status, "not-found");
  assert.equal((await reviewTransferBooking(pool, "status", "invalid", { now })).status, "invalid-reference");
  console.log("MariaDB verified synthetic transfer intake, localized decisions, concurrent approval and request tracking.");

} finally {
  await pool.end();
}
