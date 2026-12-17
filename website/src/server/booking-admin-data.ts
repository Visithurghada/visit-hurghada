import type { Pool, RowDataPacket } from "mysql2/promise";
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

export async function listAdminBookings(pool: Pool, filters: { query: string; product: string; status: string; page: number; payment?: string }) {
  // Search by exact/prefix reference. Lists intentionally omit customer data and payment evidence.
  const payment = filters.payment ?? "";
  if (!Number.isInteger(filters.page) || filters.page < 1 || filters.page > 10000
    || !/^[\da-f-]{0,36}$/i.test(filters.query)
    || !["", "transfer", "experience"].includes(filters.product)
    || !["", "pending-approval", "approved", "declined"].includes(filters.status)
    || !["", "recorded", "unrecorded"].includes(payment)) return null;
  const paymentFilter = payment === "" ? "" : `AND ${status} = 'approved'
    AND ${payment === "unrecorded" ? "NOT" : ""} EXISTS (SELECT 1 FROM booking_manual_payments p WHERE p.request_key = r.request_key)`;
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT r.reference, r.received_at, ${product} AS product, ${status} AS status
     ${joins}
     WHERE r.reference LIKE ? AND (? = '' OR ${product} = ?) AND (? = '' OR ${status} = ?) ${paymentFilter}
     ORDER BY r.received_at DESC, r.reference LIMIT 26 OFFSET ?`,
    [filters.query.toLowerCase() + "%", filters.product, filters.product, filters.status, filters.status, (filters.page - 1) * 25]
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
    `SELECT r.payload, r.received_at, ${status} AS status,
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
    receivedAt: row.received_at as Date,
    status: row.status as string,
    decidedAt: row.decided_at as Date | null,
    availabilityConfirmed: row.availability_confirmed === 1,
    operatorId: row.operator_id as string | null,
    confirmation: review && "customerMessage" in review ? review.customerMessage : null
  };
}
