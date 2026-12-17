import type { Pool, RowDataPacket } from "mysql2/promise";
import { isBookingReference, parseBookingPayload } from "./booking-review.ts";
import type { PendingBookingRequest } from "./booking-request-intake.ts";

const ledgers = {
  rehearsal: "booking_manual_payment_rehearsals",
  external: "booking_manual_payments"
} as const;
export type ManualPaymentScope = keyof typeof ledgers;

export interface ManualPayment extends RowDataPacket {
  scope: ManualPaymentScope;
  amount_minor: number;
  currency: "EUR";
  evidence_ref: string;
  recorded_by: string;
  recorded_at: Date;
}

export function manualPaymentScope(): ManualPaymentScope | null {
  const { BOOKING_DB_HOST: host, BOOKING_DB_NAME: database } = process.env;
  const staging = process.env.VH_PRIVATE_STAGING === "1";
  const rehearsal = process.env.BOOKING_MANUAL_PAYMENT_REHEARSAL === "1";
  if (process.env.BOOKING_MANUAL_PAYMENTS_ENABLED === "1") {
    return staging || database === "booking_preview" || rehearsal || process.env.BOOKING_SYNTHETIC_PAYMENTS_ENABLED === "1"
      ? null : "external";
  }
  if (rehearsal && ((host === "127.0.0.1" && database === "booking_ci") ||
    (staging && database === "booking_preview" && (host === "database" || host === "127.0.0.1")))) return "rehearsal";
  return null;
}

export function manualPaymentWritesAllowed(scope: ManualPaymentScope | null) {
  return scope === "rehearsal" || (scope === "external" && process.env.BOOKING_MANUAL_PAYMENTS_READ_ONLY !== "1");
}

export async function getManualPayment(pool: Pool, reference: string) {
  const scope = manualPaymentScope();
  if (!scope || !isBookingReference(reference)) return null;
  const [rows] = await pool.execute<ManualPayment[]>(`SELECT p.amount_minor, p.currency, p.evidence_ref, p.recorded_by, p.recorded_at
    FROM ${ledgers[scope]} p JOIN booking_requests r USING (request_key) WHERE r.reference = ?`, [reference.toLowerCase()]);
  return rows[0] ? { ...rows[0], scope } : null;
}

export function bookingTotalMinor(booking: PendingBookingRequest) {
  return booking.product === "transfer" ? booking.quotation.totalCents : Math.round((booking.quotation.breakdown?.total ?? NaN) * 100);
}

export function manualPaymentNote(scope: ManualPaymentScope, language: "en" | "de") {
  return scope === "rehearsal"
    ? language === "de" ? "Private Simulation. Es ist keine Zahlung fällig." : "Private simulation. No payment is due."
    : language === "de" ? "Die vollständige Zahlung wurde manuell bestätigt." : "Full payment has been verified manually.";
}

export async function recordManualPayment(pool: Pool, reference: string, operator: string, amount: string, evidence: string) {
  const scope = manualPaymentScope();
  if (!scope || !manualPaymentWritesAllowed(scope) || !isBookingReference(reference) || !/^\d{1,12}$/.test(amount)) return "invalid";
  if (scope === "rehearsal" ? !/^fixture-[a-zA-Z0-9_-]{1,56}$/.test(evidence)
    : !/^[a-zA-Z0-9][a-zA-Z0-9._/-]{2,63}$/.test(evidence) || /^fixture-/i.test(evidence)) return "invalid";
  const canonicalEvidence = scope === "external" ? evidence.toUpperCase() : evidence;
  const table = ledgers[scope];
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute<RowDataPacket[]>(
      "SELECT request_key, payload FROM booking_requests WHERE reference = ? FOR UPDATE", [reference.toLowerCase()]);
    const booking = parseBookingPayload(rows[0]?.payload);
    if (!booking) return "invalid";
    const requestKey = rows[0].request_key;
    const decisions = booking.product === "transfer" ? "transfer_booking_decisions" : "experience_booking_decisions";
    const [approved] = await connection.execute<RowDataPacket[]>(
      `SELECT decision FROM ${decisions} WHERE request_key = ? AND availability_confirmed = 1`, [requestKey]);
    const total = bookingTotalMinor(booking);
    if (approved[0]?.decision !== "approved" || !Number.isSafeInteger(total) || total <= 0 || total !== Number(amount)) return "invalid";

    if (scope === "external") {
      if (booking.product === "experience" && booking.privateCatalogReleaseId) return "conflict";
      const [[simulated]] = await connection.execute<RowDataPacket[]>(
        `SELECT EXISTS(SELECT 1 FROM booking_manual_payment_rehearsals WHERE request_key = ?) OR
          EXISTS(SELECT 1 FROM booking_payment_requests WHERE request_key = ?) AS present`, [requestKey, requestKey]);
      if (simulated.present) return "conflict";
    }
    const [existing] = await connection.execute<RowDataPacket[]>(
      `SELECT evidence_ref FROM ${table} WHERE request_key = ?`, [requestKey]);
    if (existing[0]) return existing[0].evidence_ref === canonicalEvidence ? "duplicate" : "conflict";
    await connection.execute(`INSERT INTO ${table}
      (request_key, amount_minor, currency, evidence_ref, recorded_by, recorded_at) VALUES (?, ?, 'EUR', ?, ?, UTC_TIMESTAMP(3))`,
      [requestKey, total, canonicalEvidence, operator]);
    await connection.commit();
    return "recorded";
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ER_DUP_ENTRY") return "conflict";
    throw error;
  } finally {
    try { await connection.rollback(); } finally { connection.release(); }
  }
}
