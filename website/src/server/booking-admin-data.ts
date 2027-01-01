import type { Pool, RowDataPacket } from "mysql2/promise";
import { isSeparateLiveaboard } from "../lib/booking-checkout-eligibility.ts";
import bookingConfig from "../data/booking-config.json" with { type: "json" };
import liveaboard from "../data/liveaboard-config.json" with { type: "json" };
import { paymentStatuses, type PaymentStatus } from "./payment-terms.ts";
import { connectBookingDatabase } from "./booking-database.ts";
import { isBookingReference, parseBookingPayload, reviewBooking } from "./booking-review.ts";

let dashboardPool: Pool | undefined;
export function getAdminPool() {
  return dashboardPool ??= connectBookingDatabase();
}

const joins = `FROM booking_requests r
  LEFT JOIN transfer_booking_decisions t USING (request_key)
  LEFT JOIN experience_booking_decisions e USING (request_key)`;
const status = "COALESCE(t.decision, e.decision, 'pending-approval')";
const product = "JSON_UNQUOTE(JSON_EXTRACT(r.payload, '$.product'))";
const separatedProducts = [...new Set([liveaboard.experienceId, ...Object.entries(bookingConfig)
  .filter(([id, config]) => isSeparateLiveaboard(id, config as { bookingModule?: "liveaboard" }))
  .map(([id]) => id)])];

export async function listAdminBookings(pool: Pool, filters: { query: string; product: string; status: string; page: number; payment?: string; changes?: string }) {
  // Search by exact/prefix reference. Lists intentionally omit customer data and payment evidence.
  const payment = filters.payment ?? "";
  const changes = filters.changes ?? "";
  if (!Number.isInteger(filters.page) || filters.page < 1 || filters.page > 10000
    || !/^[\da-f-]{0,36}$/i.test(filters.query)
    || !["", "transfer", "experience"].includes(filters.product)
    || !["", "pending-approval", "approved", "declined"].includes(filters.status)
    || !["", "recorded", "unrecorded", ...paymentStatuses].includes(payment)
    || !["", "all", "modify", "cancel"].includes(changes)) return null;
  const legacySettled = "EXISTS (SELECT 1 FROM booking_manual_payments p WHERE p.request_key = r.request_key)";
  const flexibleStatus = "(SELECT p.payment_status FROM booking_flexible_payment_summary p WHERE p.request_key = r.request_key)";
  const filterStatus = `COALESCE(${flexibleStatus}, IF(${legacySettled}, 'fully-paid', 'unpaid'))`;
  const targetStatus = payment === "recorded" ? "fully-paid" : payment === "unrecorded" ? "unpaid" : payment as PaymentStatus | "";
  const paymentFilter = targetStatus === "" ? "" : `AND ${status} = 'approved' AND ${filterStatus} = ?`;
  // The change queue joins only open request metadata. No customer note, identity or
  // payment data is returned, and separate Liveaboard reservation records are excluded.
  const queueColumns = changes ? ", c.oldest_request, c.modifications, c.cancellations" : "";
  const queueJoin = changes ? `JOIN (
      SELECT request_key, MIN(requested_at) AS oldest_request,
        SUM(kind = 'modify') AS modifications, SUM(kind = 'cancel') AS cancellations
      FROM customer_booking_changes WHERE reviewed_at IS NULL AND (? = 'all' OR kind = ?)
      GROUP BY request_key
    ) c USING (request_key)` : "";
  const ordinaryOnly = changes ? `AND JSON_QUERY(r.payload, '$.liveaboard') IS NULL
      AND (${product} = 'transfer' OR (${product} = 'experience'
        AND JSON_VALUE(r.payload, '$.draft.experience.tourId') NOT IN (${separatedProducts.map(() => "?").join(",")})))` : "";
  const order = changes ? "c.oldest_request ASC, r.reference" : "r.received_at DESC, r.reference";
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT r.reference, r.received_at, ${product} AS product, ${status} AS status${queueColumns}
     ${joins} ${queueJoin}
     WHERE r.reference LIKE ? AND (? = '' OR ${product} = ?) AND (? = '' OR ${status} = ?) ${paymentFilter} ${ordinaryOnly}
     ORDER BY ${order} LIMIT 26 OFFSET ?`,
    [...(changes ? [changes, changes] : []), filters.query.toLowerCase() + "%", filters.product, filters.product, filters.status, filters.status,
      ...(targetStatus ? [targetStatus] : []), ...(changes ? separatedProducts : []), (filters.page - 1) * 25]
  );
  return { rows: rows.slice(0, 25), more: rows.length === 26 };
}

export async function getBookingOverview(pool: Pool) {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT ${status} AS status, COUNT(*) AS count ${joins} GROUP BY ${status}`
  );
  return rows;
}

export async function getAdminBooking(pool: Pool, reference: string) {
  if (!isBookingReference(reference)) return null;
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT r.request_key, r.payload, r.received_at, ${status} AS status,
       COALESCE(t.decided_at, e.decided_at) AS decided_at,
       COALESCE(t.availability_confirmed, e.availability_confirmed) AS availability_confirmed,
       a.operator_id
     ${joins} LEFT JOIN booking_admin_audit a USING (request_key)
     WHERE r.reference = ?`, [reference.toLowerCase()]
  );
  const row = rows[0];
  const request = parseBookingPayload(row?.payload);
  if (!request) return null;
  const review = row.status === "pending-approval" ? null : await reviewBooking(pool, "status", reference);
  return {
    request,
    requestKey: row.request_key as Buffer,
    receivedAt: row.received_at as Date,
    status: row.status as string,
    decidedAt: row.decided_at as Date | null,
    availabilityConfirmed: row.availability_confirmed === 1,
    operatorId: row.operator_id as string | null,
    confirmation: review && "customerMessage" in review ? review.customerMessage : null
  };
}
