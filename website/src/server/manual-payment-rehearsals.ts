import type { Pool, RowDataPacket } from "mysql2/promise";
import { isBookingReference, parseBookingPayload } from "./booking-review.ts";

export function manualPaymentRehearsalEnabled() {
  const { BOOKING_DB_HOST: host, BOOKING_DB_NAME: database } = process.env;
  return process.env.BOOKING_MANUAL_PAYMENT_REHEARSAL === "1" && (
    (host === "127.0.0.1" && database === "booking_ci") ||
    (process.env.VH_PRIVATE_STAGING === "1" && database === "booking_preview" && (host === "database" || host === "127.0.0.1"))
  );
}

type RehearsalReceipt = RowDataPacket & {
  amount_minor: number; currency: "EUR"; evidence_ref: string; recorded_by: string; recorded_at: Date;
};

export async function getManualPaymentRehearsal(pool: Pool, reference: string) {
  if (!manualPaymentRehearsalEnabled() || !isBookingReference(reference)) return null;
  const [rows] = await pool.execute<RehearsalReceipt[]>(`SELECT p.amount_minor, p.currency, p.evidence_ref, p.recorded_by, p.recorded_at
    FROM booking_manual_payment_rehearsals p JOIN booking_requests r USING (request_key) WHERE r.reference = ?`, [reference.toLowerCase()]);
  return rows[0] ?? null;
}

export async function recordManualPaymentRehearsal(pool: Pool, reference: string, operator: string, amount: string, evidence: string) {
  if (!manualPaymentRehearsalEnabled() || !isBookingReference(reference)
      || !/^fixture-[a-zA-Z0-9_-]{1,56}$/.test(evidence) || !/^\d{1,12}$/.test(amount)) return "invalid";
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute<RowDataPacket[]>(
      "SELECT request_key, payload FROM booking_requests WHERE reference = ? FOR UPDATE", [reference.toLowerCase()]);
    const booking = parseBookingPayload(rows[0]?.payload);
    if (!booking) return "invalid";
    const requestKey = rows[0].request_key;
    const table = booking.product === "transfer" ? "transfer_booking_decisions" : "experience_booking_decisions";
    const [decisions] = await connection.execute<RowDataPacket[]>(`SELECT decision FROM ${table} WHERE request_key = ?`, [requestKey]);
    const total = booking.product === "transfer" ? booking.quotation.totalCents : Math.round((booking.quotation.breakdown?.total ?? 0) * 100);
    if (decisions[0]?.decision !== "approved" || !Number.isSafeInteger(total) || total <= 0 || total !== Number(amount)) return "invalid";
    const [existing] = await connection.execute<RowDataPacket[]>(
      "SELECT evidence_ref FROM booking_manual_payment_rehearsals WHERE request_key = ?", [requestKey]);
    if (existing[0]) return existing[0].evidence_ref === evidence ? "duplicate" : "conflict";
    await connection.execute(`INSERT INTO booking_manual_payment_rehearsals
      (request_key, amount_minor, currency, evidence_ref, recorded_by, recorded_at) VALUES (?, ?, 'EUR', ?, ?, UTC_TIMESTAMP(3))`,
      [requestKey, total, evidence, operator]);
    await connection.commit();
    return "recorded";
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ER_DUP_ENTRY") return "conflict";
    throw error;
  } finally {
    try { await connection.rollback(); } finally { connection.release(); }
  }
}
