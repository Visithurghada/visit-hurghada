import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createBookingRequestStore } from "./booking-request-store.ts";

export async function checkStagingBookingWrite(pool) {
  const key = `staging-storage-check:${randomUUID()}`;
  const request = {
    product: "transfer",
    receivedAt: new Date().toISOString(),
    draft: { paymentPreference: "cash" },
    quotation: { totalCents: 0 },
    legalAcceptance: [],
    notification: null
  };
  const connection = await pool.getConnection();
  try {
    const [tables] = await connection.query(
      "SELECT ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'booking_requests'"
    );
    assert.equal(tables[0]?.ENGINE, "InnoDB", "Booking storage check requires a transactional table");
    await connection.beginTransaction();
    try {
      const store = createBookingRequestStore(connection);
      const created = await store(key, request);
      assert.equal(created.status, "created");
      assert.deepEqual(await store(key, request), { status: "replayed", reference: created.reference });
      const [rows] = await connection.execute(
        "SELECT reference FROM booking_requests WHERE request_key = ?", [key]
      );
      assert.equal(rows[0]?.reference, created.reference);
    } finally {
      await connection.rollback();
    }
    const [remaining] = await connection.execute(
      "SELECT reference FROM booking_requests WHERE request_key = ?", [key]
    );
    assert.equal(remaining.length, 0);
  } finally {
    connection.release();
  }
}
