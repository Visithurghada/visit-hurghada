import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import type { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { isBookingReference } from "./booking-review.ts";

export const customerCookie = "__Host-vh-customer-booking";
export const customerCookieOptions = { secure: true, httpOnly: true, sameSite: "strict", path: "/", maxAge: 1800 } as const;
const digest = (value: string) => createHash("sha256").update(value).digest();
export const customerCsrf = (token: string) => digest("customer-action:" + token).toString("hex");
const isToken = (value: string) => /^[\w-]{43}$/.test(value);
const newToken = () => randomBytes(32).toString("base64url");
const fallbackDigest = Buffer.alloc(32);
const attempts = new Map<string, number>();
let windowEnds = 0;
let total = 0;

export function allowCustomerAttempt(address: string) {
  const now = Date.now();
  if (now >= windowEnds) {
    attempts.clear();
    windowEnds = now + 60_000;
    total = 0;
  }
  const count = attempts.get(address) ?? 0;
  if (total >= 64 || count >= 8) return false;
  attempts.set(address, count + 1);
  total++;
  return true;
}

export function customerOrigin() {
  const configured = process.env.BOOKING_CUSTOMER_ORIGIN;
  if (process.env.BOOKING_CUSTOMER_PORTAL_ENABLED !== "1" || !configured || !URL.canParse(configured)) return null;
  const url = new URL(configured);
  return url.protocol === "https:" && configured === url.origin ? url.origin : null;
}

export async function issueCustomerCode(pool: Pool, reference: string, operator: string) {
  const code = newToken();
  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO customer_booking_access (request_key, access_hash, access_expires_at, issued_by, issued_at)
      SELECT request_key, ?, UTC_TIMESTAMP(3) + INTERVAL 24 HOUR, ?, UTC_TIMESTAMP(3)
      FROM booking_requests WHERE reference = ?
      ON DUPLICATE KEY UPDATE access_hash=VALUES(access_hash), access_expires_at=VALUES(access_expires_at),
        issued_by=VALUES(issued_by), issued_at=VALUES(issued_at), session_hash=NULL, session_expires_at=NULL`,
    [digest(code), operator, reference.toLowerCase()]
  );
  return result.affectedRows ? code : null;
}

export async function revokeCustomerAccess(pool: Pool, reference: string) {
  await pool.execute(
    `DELETE a FROM customer_booking_access a JOIN booking_requests r USING (request_key) WHERE r.reference = ?`,
    [reference.toLowerCase()]
  );
}

export async function redeemCustomerCode(pool: Pool, reference: string, code: string) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute<RowDataPacket[]>(
      `SELECT a.request_key, a.access_hash FROM customer_booking_access a
        JOIN booking_requests r USING (request_key)
        WHERE r.reference = ? AND a.access_expires_at > UTC_TIMESTAMP(3) FOR UPDATE`,
      [isBookingReference(reference) ? reference.toLowerCase() : ""]
    );
    const grant = rows[0];
    const matches = timingSafeEqual(grant?.access_hash ?? fallbackDigest, digest(isToken(code) ? code : ""));
    if (!grant || !matches) return null;
    const token = newToken();
    await connection.execute(
      `UPDATE customer_booking_access SET access_hash=NULL, access_expires_at=NULL,
        session_hash=?, session_expires_at=UTC_TIMESTAMP(3) + INTERVAL 30 MINUTE WHERE request_key=?`,
      [digest(token), grant.request_key]
    );
    await connection.commit();
    return token;
  } finally {
    try { await connection.rollback(); } finally { connection.release(); }
  }
}

export async function customerReference(pool: Pool, token: string) {
  if (!isToken(token)) return null;
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT r.reference FROM customer_booking_access a JOIN booking_requests r USING (request_key)
      WHERE a.session_hash = ? AND a.session_expires_at > UTC_TIMESTAMP(3)`, [digest(token)]
  );
  return rows[0]?.reference as string | undefined ?? null;
}

export async function endCustomerSession(pool: Pool, token: string) {
  await pool.execute("UPDATE customer_booking_access SET session_hash=NULL, session_expires_at=NULL WHERE session_hash=?",
    [digest(token)]);
}

export async function submitCustomerChange(pool: Pool, token: string, kind: "modify" | "cancel", note: string) {
  try {
    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO customer_booking_changes (change_id, request_key, kind, customer_note, requested_at)
        SELECT ?, request_key, ?, ?, UTC_TIMESTAMP(3) FROM customer_booking_access
        WHERE session_hash=? AND session_expires_at > UTC_TIMESTAMP(3)`,
      [randomUUID(), kind, note, digest(token)]
    );
    return result.affectedRows > 0;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ER_DUP_ENTRY") return true;
    throw error;
  }
}

export async function getCustomerChanges(pool: Pool, reference: string) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT c.change_id, c.kind, c.customer_note, c.requested_at, c.reviewed_at
      FROM customer_booking_changes c JOIN booking_requests r USING (request_key)
      WHERE r.reference=? ORDER BY c.requested_at DESC LIMIT 50`, [reference.toLowerCase()]
  );
  return rows;
}

export async function reviewCustomerChange(pool: Pool, reference: string, changeId: string, operator: string) {
  if (!isBookingReference(changeId)) return;
  await pool.execute(
    `UPDATE customer_booking_changes c JOIN booking_requests r USING (request_key)
      SET c.reviewed_at=UTC_TIMESTAMP(3), c.reviewed_by=?
      WHERE r.reference=? AND c.change_id=? AND c.reviewed_at IS NULL`,
    [operator, reference.toLowerCase(), changeId]
  );
}
