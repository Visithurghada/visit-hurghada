import assert from "node:assert/strict";
import { bookingFixture, fixtureDependencies, fixtureOnly } from "../../staging/booking-fixtures.mjs";
import { receiveBookingRequest } from "../../src/server/booking-request-intake.ts";
import { createBookingRequestStore } from "../../src/server/booking-request-store.ts";
import { syntheticPaymentRehearsalBooking } from "../../src/server/payment-mode.ts";

const [database, day] = process.argv.slice(2);
assert.match(database ?? "", /^(u\d+_)?vhbookingpay$/);
assert.match(day ?? "", /^\d{4}-\d{2}-\d{2}$/);
const hex = value => "X'" + Buffer.from(value).toString("hex") + "'";
const sql = ["-- PRIVATE SIMULATION: no real customer, payment or availability.", "START TRANSACTION;"];
const now = new Date();
for (const [scenario, kind, language] of [
  ["parasail-1", "activity", "en"], ["parasail-2", "activity", "de"],
  ["parasail-3", "activity", "en"], ["luxor", "excursion", "de"], ["sahl", "one-way", "en"]
]) {
  const input = bookingFixture(kind, language, now, { day, destination: scenario === "sahl" ? "sahl-hasheesh" : undefined });
  assert(fixtureOnly(input));
  const key = "hostinger-commercial-rehearsal-" + scenario + "-" + day;
  const store = createBookingRequestStore({
    async execute(statement, [key, reference, intent, receivedAt, payload]) {
      assert.match(statement, /^INSERT INTO booking_requests/);
      assert(syntheticPaymentRehearsalBooking(Buffer.from(key), payload));
      const subject = scenario === "sahl" ? "airport:sahl-hasheesh" : scenario === "luxor" ? "3072" : "11809";
      const departure = scenario === "luxor" ? "05:00" : "09:00";
      sql.push("-- " + scenario + ": " + reference,
        "INSERT INTO booking_requests (request_key, reference, intent_hash, received_at, payload)",
        "SELECT " + [hex(key), hex(reference), hex(intent), "'" + receivedAt + "'", "CONVERT(" + hex(payload) + " USING utf8mb4)"].join(", "),
        "WHERE BINARY DATABASE() = BINARY '" + database + "'",
        "AND (EXISTS (SELECT 1 FROM admin_payment_policy_revisions WHERE scope='product' AND subject_id='" + subject + "' AND approval_evidence LIKE 'REHEARSAL-%')",
        "OR EXISTS (SELECT 1 FROM admin_supplier_assignments a JOIN admin_payment_policy_revisions p ON p.scope='supplier' AND p.subject_id=a.supplier_id",
        "JOIN admin_suppliers s ON s.supplier_id=a.supplier_id WHERE a.product_id='" + subject + "' AND a.active=TRUE AND s.status='active' AND p.approval_evidence LIKE 'REHEARSAL-COMMERCIAL-%'))",
        ...(scenario === "sahl" ? [] : [
          "AND EXISTS (SELECT 1 FROM admin_availability_audit a JOIN admin_availability_departures d USING(product_id,booking_mode,travel_date)",
          "WHERE a.product_id='" + subject + "' AND a.booking_mode='shared' AND a.travel_date='" + day + "' AND d.departure='" + departure + "'",
          "AND a.revision=1 AND a.operator_id='synthetic-commercial-fixture' AND JSON_VALUE(a.change_data,'$.source') LIKE 'REHEARSAL-COMMERCIAL-%')"]),
        "AND NOT EXISTS (SELECT 1 FROM booking_requests WHERE request_key=" + hex(key) + ");");
    }
  });
  const result = await receiveBookingRequest(fixtureDependencies, (key, request, mode) =>
    store(key, { ...request, notification: { ...request.notification, recipient: "guest@example.test" } }, mode), key, input, now);
  assert.equal(result.status, "pending-approval");
}
sql.push("COMMIT;");
process.stdout.write(sql.join("\n") + "\n");
