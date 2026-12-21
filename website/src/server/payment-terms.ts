import { hostingerPaymentRehearsalEnabled } from "./payment-mode.ts";
import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import { addCalendarDays, localDepartureToUtc } from "../lib/booking-availability.ts";
import type { PendingBookingRequest } from "./booking-request-intake.ts";

const millisecondsPerDay = 86_400_000;
type Kind = "full" | "percentage" | "fixed";
type Scope = "supplier" | "product";
export const paymentStatuses = ["unpaid", "partially-paid", "fully-paid", "overdue", "refunded"] as const;
export type PaymentStatus = typeof paymentStatuses[number];

interface Policy {
  kind: Kind;
  depositValue: number;
  depositAfterDays: number | null;
  balanceBeforeDays: number;
}
type PolicyRow = RowDataPacket & {
  policy_id: string;
  kind: Kind;
  deposit_value: number;
  deposit_after_days: number | null;
  balance_before_days: number;
  approval_evidence: string;
  approved_by: string;
  approved_at: Date;
  subject_id: string;
  scope: Scope;
};

export function bookingTotalMinor(booking: PendingBookingRequest) {
  return booking.product === "transfer" ? booking.quotation.totalCents : Math.round((booking.quotation.breakdown?.total ?? NaN) * 100);
}

function unsigned(value: string | null, max: number) {
  if (!value || !/^\d{1,12}$/.test(value) || Number(value) > max) return null;
  return Number(value);
}

export function readPaymentPolicy(form: URLSearchParams) {
  const kind = form.get("kind");
  const approvalEvidence = form.get("approval_evidence")?.trim() ?? "";
  const balanceBeforeDays = unsigned(form.get("balance_before_days"), 730);
  if (!approvalEvidence || approvalEvidence.length > 300 || form.get("approved") !== "yes" ||
    balanceBeforeDays === null || (kind !== "full" && kind !== "percentage" && kind !== "fixed")) return null;
  const percentage = form.get("deposit_percentage") ?? "";
  const fixed = form.get("deposit_minor") ?? "";
  if ((kind !== "percentage" && percentage) || (kind !== "fixed" && fixed)) return null;
  const percentParts = /^(\d{1,2})(?:[.,](\d{1,2}))?$/.exec(percentage);
  const depositValue = kind === "full" ? 0 : kind === "fixed" ? unsigned(fixed, 999_999_999_999)
    : percentParts ? Number(percentParts[1]) * 100 + Number((percentParts[2] ?? "").padEnd(2, "0")) : null;
  const depositAfterDays = kind === "full" ? null : unsigned(form.get("deposit_after_days"), 730);
  if (kind !== "full" && (!depositValue || depositAfterDays === null)) return null;
  return { kind, depositValue: depositValue ?? 0, depositAfterDays, balanceBeforeDays, approvalEvidence };
}

export async function publishPaymentPolicy(pool: Pool, scope: Scope, subject: string,
  draft: NonNullable<ReturnType<typeof readPaymentPolicy>>, operator: string) {
  const [result] = await pool.execute(
    `INSERT INTO admin_payment_policy_revisions (scope,subject_id,kind,deposit_value,deposit_after_days,
      balance_before_days,approval_evidence,approved_by,approved_at)
      VALUES (?,?,?,?,?,?,?,?,UTC_TIMESTAMP(3))`,
    [scope, subject, draft.kind, draft.depositValue, draft.depositAfterDays, draft.balanceBeforeDays, draft.approvalEvidence, operator]
  );
  return result;
}

export async function recentPaymentPolicies(pool: Pool, scope: Scope, subject?: string) {
  const [rows] = await pool.execute<PolicyRow[]>(
    `SELECT * FROM admin_payment_policy_revisions WHERE scope = ? ${subject ? "AND subject_id = ?" : ""}
      ORDER BY policy_id DESC LIMIT 20`, subject ? [scope, subject] : [scope]);
  return rows;
}

function itinerary(booking: PendingBookingRequest) {
  if (booking.product === "transfer") {
    const { from, to, outbound } = booking.draft.transfer;
    const [date, time] = outbound.dateTime.split("T");
    return { product: from + ":" + to, date, time, mode: null };
  }
  const { tourId, date, mode } = booking.draft.experience;
  return { product: tourId, date, time: booking.quotation.departure ?? null, mode };
}

export function calculatePaymentTerms(policy: Policy, totalMinor: number, confirmedAt: Date, travelDate: string, travelTime: string) {
  if (!Number.isSafeInteger(totalMinor) || totalMinor < 1) return null;
  // Percentage uses basis points and rounds a fractional cent half up.
  const depositMinor = policy.kind === "full" ? 0 : policy.kind === "fixed" ? policy.depositValue :
    Number((BigInt(totalMinor) * BigInt(policy.depositValue) + 5000n) / 10000n);
  if (policy.kind !== "full" && (depositMinor <= 0 || depositMinor >= totalMinor)) return null;
  const depositDue = policy.depositAfterDays === null ? null :
    new Date(confirmedAt.getTime() + policy.depositAfterDays * millisecondsPerDay);
  const balanceDue = localDepartureToUtc(addCalendarDays(travelDate, -policy.balanceBeforeDays), travelTime);
  if (!balanceDue || balanceDue < confirmedAt || (depositDue && depositDue > balanceDue)) return null;
  return { totalMinor, depositMinor, depositDue, balanceDue };
}

export async function resolvePaymentTerms(connection: Pool | PoolConnection, booking: PendingBookingRequest, now = new Date()) {
  if (booking.product === "experience" && booking.privateCatalogReleaseId) return "simulated" as const;
  const { product, date, time, mode } = itinerary(booking);
  const [[override]] = await connection.execute<PolicyRow[]>(
    `SELECT * FROM admin_payment_policy_revisions WHERE scope = 'product' AND subject_id = ? ORDER BY policy_id DESC LIMIT 1`,
    [product]);
  let rule = override;
  if (!rule && booking.product === "experience" && booking.liveaboard) {
    [[rule]] = await connection.execute<PolicyRow[]>(
      `SELECT p.* FROM admin_payment_policy_revisions p JOIN admin_suppliers s ON s.supplier_id=p.subject_id
       WHERE p.scope='supplier' AND p.subject_id=? AND s.status='active' ORDER BY p.policy_id DESC LIMIT 1`,
      [booking.liveaboard.supplier]);
  } else if (!rule) {
    const [suppliers] = await connection.execute<RowDataPacket[]>(
      `SELECT a.supplier_id, MAX(a.booking_mode IS NOT NULL) AS is_departure
       FROM admin_supplier_assignments a JOIN admin_suppliers s USING (supplier_id)
       WHERE a.product_id = ? AND a.active = TRUE AND s.status = 'active'
       AND (a.booking_mode IS NULL OR (a.booking_mode = ? AND a.travel_date = ? AND a.departure = ?))
       GROUP BY a.supplier_id ORDER BY is_departure DESC, a.supplier_id LIMIT 2`, [product, mode, date, time]);
    const [first, second] = suppliers;
    if (first && second && first.is_departure === second.is_departure) return "ambiguous" as const;
    if (first) {
      [[rule]] = await connection.execute<PolicyRow[]>(
        `SELECT * FROM admin_payment_policy_revisions WHERE scope = 'supplier' AND subject_id = ? ORDER BY policy_id DESC LIMIT 1`,
        [first.supplier_id]);
    }
  }
  if (!rule || (hostingerPaymentRehearsalEnabled() && !rule.approval_evidence.startsWith("REHEARSAL-"))) return "missing" as const;
  const calculated = time && calculatePaymentTerms({
    kind: rule.kind, depositValue: Number(rule.deposit_value), depositAfterDays: rule.deposit_after_days,
    balanceBeforeDays: rule.balance_before_days
  }, bookingTotalMinor(booking), now, date, time);
  if (!calculated) return "invalid" as const;
  return { ...calculated, policyId: String(rule.policy_id), kind: rule.kind };
}

export async function snapshotPaymentTerms(connection: PoolConnection, requestKey: Buffer, booking: PendingBookingRequest,
  now: Date, expectedPolicy: string | undefined) {
  const resolved = await resolvePaymentTerms(connection, booking, now);
  if (typeof resolved === "string") return resolved;
  const { totalMinor, depositMinor, depositDue, balanceDue, policyId } = resolved;
  if (policyId !== expectedPolicy) return "review" as const;
  await connection.execute(
    "INSERT INTO booking_payment_terms VALUES (?,?,'EUR',?,?,?,?,?)",
    [requestKey, policyId, totalMinor, depositMinor, depositDue, balanceDue, now]);
  return "created" as const;
}
