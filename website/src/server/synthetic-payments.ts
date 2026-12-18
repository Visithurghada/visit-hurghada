import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { Pool, RowDataPacket } from "mysql2/promise";
import { isBookingReference, parseBookingPayload } from "./booking-review.ts";

type Status = "pending" | "failed" | "paid" | "partially_refunded" | "refunded";
interface PaymentEvent {
  id: string;
  paymentId: string;
  kind: "succeeded" | "failed" | "refunded";
  transactionReference: string;
  currency: "EUR";
  amountMinor: number;
}
export type PaymentEventVerification =
  | { status: "verified"; event: PaymentEvent }
  | { status: "invalid-signature" | "invalid-event" };

export interface PaymentEventAdapter {
  verify(raw: string, signature: string): PaymentEventVerification;
}
interface PaymentRow extends RowDataPacket {
  payment_id: string;
  amount_minor: number;
  captured_minor: number;
  refunded_minor: number;
  status: Status;
  currency: "EUR";
  transaction_reference: string | null;
  expires_at: Date;
  expired: 0 | 1;
}

function syntheticSecret() {
  const secret = process.env.BOOKING_SYNTHETIC_PAYMENT_SECRET;
  const sandbox = (process.env.BOOKING_DB_HOST === "127.0.0.1" && process.env.BOOKING_DB_NAME === "booking_ci") ||
    (["database", "127.0.0.1"].includes(process.env.BOOKING_DB_HOST ?? "") && process.env.BOOKING_DB_NAME === "booking_preview" &&
      process.env.VH_PRIVATE_STAGING === "1");
  return process.env.BOOKING_SYNTHETIC_PAYMENTS_ENABLED === "1" && sandbox && secret && /^[a-f0-9]{64}$/.test(secret)
    ? Buffer.from(secret, "hex") : null;
}

export const syntheticPaymentsEnabled = () => syntheticSecret() !== null;
const sign = (raw: string, key: Buffer) => createHmac("sha256", key).update(raw).digest();
const validMinor = (value: number) => Number.isSafeInteger(value) && value > 0;
const duplicate = (error: unknown) =>
  Boolean(error && typeof error === "object" && "code" in error && error.code === "ER_DUP_ENTRY");

export async function createSyntheticPayment(pool: Pool, reference: string, operator: string, expiresAt: Date) {
  if (!syntheticPaymentsEnabled() || !isBookingReference(reference)
    || !Number.isFinite(expiresAt.getTime()) || expiresAt <= new Date()) return null;

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute<RowDataPacket[]>(
      `SELECT request_key, payload FROM booking_requests WHERE reference = ? FOR UPDATE`, [reference.toLowerCase()]
    );
    const request = parseBookingPayload(rows[0]?.payload);
    if (!request || (request.product === "experience" && request.liveaboard)) return null;
    const requestKey = rows[0].request_key;
    const [[settled]] = await connection.execute<RowDataPacket[]>(
      `SELECT EXISTS(SELECT 1 FROM booking_manual_payments WHERE request_key = ?) OR
        EXISTS(SELECT 1 FROM booking_payment_terms WHERE request_key = ?) AS present`, [requestKey, requestKey]
    );
    if (settled.present) return null;
    const [existing] = await connection.execute<PaymentRow[]>(
      "SELECT payment_id FROM booking_payment_requests WHERE request_key = ?", [requestKey]
    );
    if (existing[0]) return existing[0].payment_id;
    const table = request.product === "transfer" ? "transfer_booking_decisions" : "experience_booking_decisions";
    const [decisions] = await connection.execute<RowDataPacket[]>(`SELECT decision FROM ${table} WHERE request_key=?`, [requestKey]);
    if (decisions[0]?.decision !== "approved") return null;

    const total = request.product === "transfer" ? request.quotation.totalCents
      : Math.round((request.quotation.breakdown?.total ?? 0) * 100);
    if (!validMinor(total)) return null;
    const paymentId = randomUUID();
    await connection.execute(
      `INSERT INTO booking_payment_requests (payment_id,request_key,currency,amount_minor,expires_at,created_at,created_by)
       VALUES (?,?,'EUR',?,?,UTC_TIMESTAMP(3),?)`, [paymentId, requestKey, total, expiresAt, operator]
    );
    await connection.commit();
    return paymentId;
  } finally {
    try { await connection.rollback(); } finally { connection.release(); }
  }
}

function parsePaymentEvent(raw: string): PaymentEvent | null {
  try {
    const event = JSON.parse(raw);
    return event && typeof event.id === "string" && isBookingReference(event.id)
      && typeof event.paymentId === "string" && isBookingReference(event.paymentId)
      && ["succeeded", "failed", "refunded"].includes(event.kind)
      && typeof event.transactionReference === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(event.transactionReference)
      && event.currency === "EUR" && validMinor(event.amountMinor) ? event : null;
  } catch { return null; }
}

function syntheticAdapter(secret: Buffer): PaymentEventAdapter {
  return {
    verify(raw, signature) {
      if (Buffer.byteLength(raw) > 4096 || !/^[a-f0-9]{64}$/.test(signature)
        || !timingSafeEqual(sign(raw, secret), Buffer.from(signature, "hex"))) return { status: "invalid-signature" };
      const event = parsePaymentEvent(raw);
      return event ? { status: "verified", event } : { status: "invalid-event" };
    }
  };
}

export async function applySyntheticWebhook(pool: Pool, raw: string, signature: string) {
  const secret = syntheticSecret();
  if (!secret) return "disabled";
  const verification = syntheticAdapter(secret).verify(raw, signature);
  if (verification.status !== "verified") return verification.status;
  const { event } = verification;
  const hash = createHash("sha256").update(raw).digest();

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute<PaymentRow[]>(
      "SELECT *, expires_at <= UTC_TIMESTAMP(3) AS expired FROM booking_payment_requests WHERE payment_id=? FOR UPDATE",
      [event.paymentId]
    );
    const payment = rows[0];
    if (!payment || event.currency !== payment.currency) return "invalid-payment";
    const [prior] = await connection.execute<RowDataPacket[]>("SELECT body_hash FROM booking_payment_events WHERE event_id=?", [event.id]);
    if (prior[0]) return timingSafeEqual(prior[0].body_hash, hash) ? "duplicate" : "conflict";

    let { status, transaction_reference: reference } = payment;
    let captured = Number(payment.captured_minor), refunded = Number(payment.refunded_minor);
    const total = Number(payment.amount_minor);
    let outcome: "applied" | "ignored" = "applied";
    if (event.kind === "refunded") {
      if (!reference || event.transactionReference !== reference || event.amountMinor > captured - refunded) return "invalid-refund";
      refunded += event.amountMinor;
      status = refunded === captured ? "refunded" : "partially_refunded";
    } else {
      if (event.amountMinor !== total) return "invalid-amount";
      if (captured || payment.expired) outcome = "ignored";
      else if (event.kind === "failed") status = "failed";
      else {
        captured = total;
        reference = event.transactionReference;
        status = "paid";
      }
    }

    await connection.execute(
      `INSERT INTO booking_payment_events (event_id,payment_id,body_hash,transaction_reference,kind,amount_minor,outcome,received_at)
       VALUES (?,?,?,?,?,?,?,UTC_TIMESTAMP(3))`,
      [event.id, event.paymentId, hash, event.transactionReference, event.kind, event.amountMinor, outcome]
    );
    if (outcome === "applied") await connection.execute(
      `UPDATE booking_payment_requests SET status=?,captured_minor=?,refunded_minor=?,transaction_reference=? WHERE payment_id=?`,
      [status, captured, refunded, reference, event.paymentId]
    );
    await connection.commit();
    return outcome;
  } catch (error) {
    if (duplicate(error)) return "conflict";
    throw error;
  } finally {
    try { await connection.rollback(); } finally { connection.release(); }
  }
}

export function signSyntheticEvent(event: PaymentEvent) {
  const secret = syntheticSecret();
  if (!secret) throw new Error("Synthetic payments are disabled");
  const raw = JSON.stringify(event);
  return { raw, signature: sign(raw, secret).toString("hex") };
}

export async function getSyntheticPayment(pool: Pool, reference: string) {
  if (!syntheticPaymentsEnabled()) return null;
  const [rows] = await pool.execute<PaymentRow[]>(
    `SELECT p.*, p.expires_at <= UTC_TIMESTAMP(3) AS expired FROM booking_payment_requests p
     JOIN booking_requests r USING (request_key) WHERE reference=?`, [reference.toLowerCase()]
  );
  const payment = rows[0];
  if (!payment) return null;
  const [events] = await pool.execute<RowDataPacket[]>(
    `SELECT kind, amount_minor, outcome, received_at, transaction_reference
     FROM booking_payment_events WHERE payment_id=? ORDER BY received_at, event_id`, [payment.payment_id]
  );
  return { ...payment, events, balanceMinor: Number(payment.amount_minor) - Number(payment.captured_minor) };
}
