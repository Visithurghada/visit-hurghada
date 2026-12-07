import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import checkoutConfig from "../src/data/checkout-config.json" with { type: "json" };
import legalFingerprints from "../src/data/legal/fingerprints.json" with { type: "json" };
import { createBookingRequestHandler } from "../src/server/booking-request-http.ts";
import { createBookingRequestStore } from "../src/server/booking-request-store.ts";
import { sendPendingBookingNotifications } from "../src/server/send-booking-notifications.ts";

export async function submitSyntheticTransfer(pool, key) {
  const checkout = structuredClone(checkoutConfig);
  checkout.checkoutEnabled = true;
  checkout.legalAcceptance.submissionEnabled = true;
  const fingerprints = structuredClone(legalFingerprints);
  fingerprints.documentsApproved = true;
  const entries = Object.entries({ terms: "accept", privacy: "acknowledge", cancellation: "display" })
    .map(([documentId, action]) => {
      const entry = fingerprints.documents[documentId].en;
      Object.assign(entry, { effectiveDate: "2027-01-01", published: true, status: "published" });
      return { documentId, language: "en", version: entry.version, effectiveDate: entry.effectiveDate,
        contentHash: entry.contentHash, action, confirmed: true };
    });
  const origin = "https://booking.example.test";
  const handler = createBookingRequestHandler(
    { draft: { checkout }, legalPolicy: checkout.legalAcceptance, fingerprints },
    origin, createBookingRequestStore(pool), () => true, () => new Date("2027-06-01T10:00:00Z")
  );
  const submission = {
    product: "transfer", language: "en", paymentPreference: "online", currency: "EUR",
    customer: { firstName: "Staging", lastName: "Fixture", email: "fixture@example.test",
      phone: "+49 170 1234567", country: "Germany", specialRequests: "" },
    legal: { language: "en", entries },
    transfer: {
      from: "hurghada", to: "luxor", trip: "round-trip", vehicle: "minivan",
      passengers: 8, suitcases: 8,
      outbound: { dateTime: "2027-06-07T08:30", pickup: "Hotel", dropoff: "Museum" },
      returning: { dateTime: "2027-06-07T17:00", pickup: "Museum", dropoff: "Hotel" }
    }
  };
  const submit = () => handler(new Request(origin + "/api/booking-requests", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify(submission)
  }), "192.0.2.1");
  const response = await submit();
  const booking = await response.json();
  assert.equal(response.status, 200);
  assert.equal(booking.status, "pending-approval");
  assert.equal(booking.paymentDueNow, false);
  assert.deepEqual(await (await submit()).json(), booking);

  return booking;
}

export async function checkBookingNotificationFlow(pool) {
  const key = randomUUID();
  const booking = await submitSyntheticTransfer(pool, key);
  const mail = [];
  const rejected = { sendMail: async () => ({ accepted: [] }) };
  await assert.rejects(sendPendingBookingNotifications(pool, rejected, "sender@example.test", key), /Booking email was rejected/);
  const readRows = async () => (await pool.execute(
    "SELECT notification_sent_at FROM booking_requests WHERE request_key = ?", [key]
  ))[0];
  const pending = await readRows();
  assert.equal(pending.length, 1);
  assert.equal(pending[0].notification_sent_at, null);

  const transport = { sendMail: async message => {
    mail.push(message);
    return { accepted: [message.to] };
  }};
  await sendPendingBookingNotifications(pool, transport, "sender@example.test", key);
  await sendPendingBookingNotifications(pool, transport, "sender@example.test", key);
  assert.equal(mail.length, 1);
  assert.equal(mail[0].to, "info@visit-hurghada.de");
  assert.equal(mail[0].messageId, `<booking-${booking.reference}@visit-hurghada.de>`);
  assert.match(mail[0].text, /Indicative quote: 324 EUR/);
  assert.match(mail[0].text, /team emails payment link after approval/);
  assert.ok((await readRows())[0].notification_sent_at);
  console.log("Checkout notification flow verified with MariaDB and a captured email.");
}
