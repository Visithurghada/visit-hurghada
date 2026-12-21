import assert from "node:assert/strict";
import { bookingFixture, fixtureDependencies, fixtureOnly } from "../../staging/booking-fixtures.mjs";
import { receiveBookingRequest } from "../../src/server/booking-request-intake.ts";
import { createBookingRequestStore } from "../../src/server/booking-request-store.ts";

const [database] = process.argv.slice(2);
if (!/^(u\d+_)?vhbookingpay$/.test(database ?? "")) {
  throw new Error("Specify the dedicated vhbookingpay database, with its account prefix if applicable");
}

const sql = ["-- Private payment rehearsal. Synthetic transfers only.",
  "-- Select " + database + " before importing. A repeat import creates no new bookings.",
  "START TRANSACTION;"];
const hex = value => "X'" + Buffer.from(value).toString("hex") + "'";
const now = new Date();
for (const [kind, language] of [["full", "en"], ["percentage", "de"], ["fixed", "en"]]) {
  const input = bookingFixture("one-way", language, now);
  assert(fixtureOnly(input));
  const store = createBookingRequestStore({
    async execute(statement, [key, reference, intent, receivedAt, payload]) {
      assert.match(statement, /^INSERT INTO booking_requests/);
      sql.push(
        "-- " + kind + " policy test: " + reference,
        "INSERT INTO booking_requests (request_key, reference, intent_hash, received_at, payload)",
        "SELECT " + [hex(key), hex(reference), hex(intent), "'" + receivedAt + "'", "CONVERT(" + hex(payload) + " USING utf8mb4)"].join(", "),
        "WHERE BINARY DATABASE() = BINARY '" + database + "'",
        "  AND NOT EXISTS (SELECT 1 FROM booking_requests WHERE request_key = " + hex(key) + ");");
    }
  });
  const result = await receiveBookingRequest(fixtureDependencies, (key, request, mode) =>
    store(key, { ...request, notification: { ...request.notification, recipient: "guest@example.test" } }, mode),
  "hostinger-payment-rehearsal-" + kind, input, now);
  assert.equal(result.status, "pending-approval");
}
sql.push("COMMIT;");
process.stdout.write(sql.join("\n") + "\n");
