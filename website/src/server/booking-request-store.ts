import { createHash, randomUUID } from "node:crypto";
import type { Pool, RowDataPacket } from "mysql2/promise";
import type { StorePendingBookingRequest } from "./booking-request-intake.ts";

export function createBookingRequestStore(pool: Pool): StorePendingBookingRequest {
  return async (key, request) => {
    const reference = randomUUID();
    const intentHash = createHash("sha256").update(JSON.stringify([
      request.product, request.draft, request.legalAcceptance,
      ...(request.product === "experience" && request.privateCatalogReleaseId ? [request.privateCatalogReleaseId] : [])
    ])).digest("hex");

    try {
      await pool.execute(
        `INSERT INTO booking_requests
           (request_key, reference, intent_hash, received_at, payload)
         VALUES (?, ?, ?, ?, ?)`,
        [key, reference, intentHash, request.receivedAt.slice(0, -1).replace("T", " "), JSON.stringify(request)]
      );
      return { status: "created", reference };
    } catch (error) {
      if (!(error && typeof error === "object" && "code" in error && error.code === "ER_DUP_ENTRY")) {
        throw error;
      }

      const [rows] = await pool.execute<RowDataPacket[]>(
        "SELECT reference, intent_hash FROM booking_requests WHERE request_key = ?",
        [key]
      );
      const original = rows[0];
      if (!original) throw error;
      return original.intent_hash === intentHash
        ? { status: "replayed", reference: original.reference }
        : { status: "conflict" };
    }
  };
}
