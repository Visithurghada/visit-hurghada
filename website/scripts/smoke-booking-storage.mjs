import { checkBookingNotificationFlow } from "./smoke-booking-notification-flow.mjs";
import { checkStagingBookingWrite } from "../src/server/check-staging-booking-write.mjs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { connectBookingDatabase } from "../src/server/booking-database.ts";
import { createBookingRequestStore } from "../src/server/booking-request-store.ts";

if (process.env.BOOKING_DB_NAME !== "booking_ci" || process.env.BOOKING_DB_HOST !== "127.0.0.1") {
  throw new Error("Run the booking storage check against the isolated local CI database");
}

const pool = connectBookingDatabase();
const key = randomUUID();
try {
  const schema = await readFile(new URL("../database/booking-requests.sql", import.meta.url), "utf8");
  await pool.query(schema);
  await checkStagingBookingWrite(pool);
  await checkBookingNotificationFlow(pool);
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
} finally {
  await pool.end();
}
