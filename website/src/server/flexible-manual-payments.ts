import type { Pool, RowDataPacket } from "mysql2/promise";
import { isBookingReference } from "./booking-review.ts";
import { flexiblePaymentWritesAllowed, hostingerPaymentRehearsalEnabled, manualPaymentScope, syntheticPaymentRehearsalBooking } from "./payment-mode.ts";
import type { PaymentStatus } from "./payment-terms.ts";

type Kind = "payment" | "refund" | "correction";
type Summary = RowDataPacket & {
  total_minor: number;
  deposit_minor: number;
  deposit_due: Date | null;
  balance_due: Date;
  net_minor: number;
  outstanding_minor: number;
  payment_status: PaymentStatus;
};
type Entry = RowDataPacket & {
  event_id: number;
  kind: Kind;
  delta_minor: number;
  related_event: number | null;
  evidence_ref: string;
  reason: string;
  recorded_by: string;
  recorded_at: Date;
};
export type FlexiblePayment = { summary: Summary; entries: Entry[]; rehearsal: boolean };
type EventInput = { kind: Kind; amount: number; related: number | null; evidence: string; reason: string };

export function readManualPaymentEvent(form: URLSearchParams): EventInput | null {
  const kind = form.get("kind");
  const amount = form.get("amount") ?? "";
  const related = form.get("related") ?? "";
  const evidence = form.get("evidence")?.trim() ?? "";
  const reason = form.get("reason")?.trim() ?? "";
  if (form.get("verified") !== "yes" || (kind !== "payment" && kind !== "refund" && kind !== "correction")
    || !/^[a-zA-Z0-9][a-zA-Z0-9._/-]{2,63}$/.test(evidence) || /^fixture-/i.test(evidence)
    || reason.length > 300 || (kind !== "payment" && !reason)) return null;
  if (kind !== "correction" && (!/^\d{1,12}$/.test(amount) || Number(amount) < 1)) return null;
  if (kind !== "payment" && (!/^\d{1,15}$/.test(related) || Number(related) < 1)) return null;
  return { kind, amount: kind === "correction" ? 0 : Number(amount), related: kind === "payment" ? null : Number(related),
    evidence: evidence.toUpperCase(), reason };
}

export async function getFlexiblePayment(pool: Pool, reference: string, staff = false): Promise<FlexiblePayment | null> {
  const rehearsal = hostingerPaymentRehearsalEnabled();
  if ((!rehearsal && manualPaymentScope() !== "external") || !isBookingReference(reference)) return null;
  // Fetch balances and history in one consistent MariaDB read. Public document models never receive internal audit fields.
  const audit = staff ? ",e.evidence_ref,e.reason,e.recorded_by" : "";
  const fixture = rehearsal ? ",r.payload AS rehearsal_payload" : "";
  const [rows] = await pool.execute<(Summary & Entry)[]>(
    `SELECT p.*,e.event_id,e.kind,e.delta_minor,e.related_event,e.recorded_at${audit}${fixture}
      FROM booking_requests r JOIN booking_flexible_payment_summary p USING(request_key)
      LEFT JOIN booking_manual_payment_events e USING(request_key)
      WHERE r.reference = ? ORDER BY e.event_id`, [reference.toLowerCase()]);
  const [summary] = rows;
  if (!summary || (rehearsal && !syntheticPaymentRehearsalBooking(summary.request_key, summary.rehearsal_payload))) return null;
  if (rehearsal) for (const row of rows) delete row.rehearsal_payload;
  return { summary, entries: rows.filter(row => row.event_id !== null), rehearsal };
}

function computeDelta(event: EventInput, entries: Entry[]) {
  if (event.kind === "payment") return event.amount;
  const target = entries.find(entry => Number(entry.event_id) === event.related);
  if (!target || target.kind === "correction") return null;
  const reversed = new Set(entries.filter(entry => entry.kind === "correction").map(entry => Number(entry.related_event)));
  if (reversed.has(Number(target.event_id))) return null;
  if (event.kind === "correction" && target.kind === "refund") return -Number(target.delta_minor);
  const refunded = entries.filter(entry => entry.kind === "refund" && Number(entry.related_event) === event.related &&
    !reversed.has(Number(entry.event_id))).reduce((sum, entry) => sum - Number(entry.delta_minor), 0);
  if (event.kind === "correction") return refunded === 0 ? -Number(target.delta_minor) : null;
  return target.kind === "payment" && event.amount <= Number(target.delta_minor) - refunded ? -event.amount : null;
}

export async function appendManualPaymentEvent(pool: Pool, reference: string, event: EventInput, operator: string) {
  const rehearsal = hostingerPaymentRehearsalEnabled();
  if (!flexiblePaymentWritesAllowed() || !isBookingReference(reference) ||
    (rehearsal !== /^REHEARSAL-[A-Z0-9._/-]+$/.test(event.evidence))) return "invalid";
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[booking]] = await connection.execute<RowDataPacket[]>(
      "SELECT request_key, payload, JSON_QUERY(payload,'$.liveaboard') IS NOT NULL AS liveaboard FROM booking_requests WHERE reference = ? FOR UPDATE", [reference.toLowerCase()]);
    if (!booking || (rehearsal && !syntheticPaymentRehearsalBooking(booking.request_key, booking.payload))) return "invalid";
    const [[summary]] = await connection.execute<Summary[]>(
      "SELECT * FROM booking_flexible_payment_summary WHERE request_key = ?", [booking.request_key]);
    if (!summary) return "invalid";
    const [entries] = await connection.execute<Entry[]>(
      "SELECT * FROM booking_manual_payment_events WHERE request_key = ? ORDER BY event_id", [booking.request_key]);
    const existing = entries.find(entry => entry.evidence_ref === event.evidence);
    if (existing) {
      return existing.kind === event.kind && (existing.related_event === null ? null : Number(existing.related_event)) === event.related
        && existing.reason === event.reason && (event.kind === "correction" || Math.abs(Number(existing.delta_minor)) === event.amount)
        ? "duplicate" : "conflict";
    }
    if (event.kind === "payment" && booking.liveaboard) {
      const [[cancelled]] = await connection.execute<RowDataPacket[]>(
        "SELECT request_key FROM liveaboard_booking_cancellations WHERE request_key=?", [booking.request_key]);
      if (cancelled) return "invalid";
    }
    const delta = computeDelta(event, entries);
    if (delta === null || (event.kind === "payment" && summary.payment_status === "refunded")) return "invalid";
    const next = Number(summary.net_minor) + delta;
    if (next < 0 || next > Number(summary.total_minor)) return "invalid";

    await connection.execute("INSERT INTO booking_manual_evidence VALUES (?,?)", [event.evidence, booking.request_key]);
    await connection.execute(
      `INSERT INTO booking_manual_payment_events
       (request_key,kind,delta_minor,related_event,evidence_ref,reason,recorded_by,recorded_at)
       VALUES (?,?,?,?,?,?,?,UTC_TIMESTAMP(3))`,
      [booking.request_key, event.kind, delta, event.related, event.evidence, event.reason, operator]);
    await connection.commit();
    return "recorded";
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ER_DUP_ENTRY") return "conflict";
    throw error;
  } finally {
    try { await connection.rollback(); } finally { connection.release(); }
  }
}

const labels = {
  unpaid: ["Unpaid", "Unbezahlt"],
  "partially-paid": ["Partially paid", "Teilweise bezahlt"],
  "fully-paid": ["Fully paid", "Vollständig bezahlt"],
  overdue: ["Overdue", "Überfällig"],
  refunded: ["Refunded", "Erstattet"],
  payment: ["Payment", "Zahlung"],
  refund: ["Refund", "Erstattung"],
  correction: ["Correction", "Korrektur"]
} as const;

export const paymentLabel = (label: keyof typeof labels, language: "en" | "de") => labels[label][language === "de" ? 1 : 0];
export const flexiblePaymentNote = (language: "en" | "de") => language === "de"
  ? "Deine Zahlungsbedingungen und den aktuellen Stand findest du in der Buchungsübersicht."
  : "See your booking summary for the agreed payment terms and current payment status.";
