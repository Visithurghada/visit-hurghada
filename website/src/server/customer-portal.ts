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
export async function allowCustomerAttempt(pool: Pool, address: string) {
  const connection = await pool.getConnection();
  const global = Buffer.alloc(0);
  try {
    await connection.beginTransaction();
    await connection.execute(`INSERT INTO customer_login_limits (scope, window_minute, attempts)
      VALUES (?, 0, 0) ON DUPLICATE KEY UPDATE scope = VALUES(scope)`, [global]);
    const [rows] = await connection.execute<RowDataPacket[]>(`SELECT window_minute, attempts,
      FLOOR(UNIX_TIMESTAMP() / 60) AS current_minute FROM customer_login_limits WHERE scope = ? FOR UPDATE`, [global]);
    const minute = Number(rows[0].current_minute);
    const sameWindow = Number(rows[0].window_minute) === minute;
    const total = sameWindow ? Number(rows[0].attempts) : 0;
    if (total >= 64) return false;
    if (!sameWindow) await connection.execute("DELETE FROM customer_login_limits WHERE window_minute < ? AND scope <> ?", [minute, global]);
    const scope = digest(`${minute}:${address}`);
    const [clients] = await connection.execute<RowDataPacket[]>("SELECT attempts FROM customer_login_limits WHERE scope = ?", [scope]);
    if (Number(clients[0]?.attempts ?? 0) >= 8) return false;
    await connection.execute(`INSERT INTO customer_login_limits (scope, window_minute, attempts)
      VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE attempts = attempts + 1`, [scope, minute]);
    await connection.execute("UPDATE customer_login_limits SET window_minute = ?, attempts = ? WHERE scope = ?", [minute, total + 1, global]);
    await connection.commit();
    return true;
  } finally {
    try { await connection.rollback(); } finally { connection.release(); }
  }
}

export function managedBookingOrigin() {
  return process.env.VH_HOSTINGER_BOOKING_RUNTIME || null;
}

export function customerOrigin() {
  const configured = process.env.BOOKING_CUSTOMER_ORIGIN;
  const isolated = (configured && configured === managedBookingOrigin()) || (process.env.BOOKING_DB_HOST === "127.0.0.1" && process.env.BOOKING_DB_NAME === "booking_ci") ||
    (process.env.VH_PRIVATE_STAGING === "1" && process.env.BOOKING_DB_NAME === "booking_preview" &&
      ["database", "127.0.0.1"].includes(process.env.BOOKING_DB_HOST ?? ""));
  if (!isolated || process.env.BOOKING_CUSTOMER_PORTAL_ENABLED !== "1" || !configured || !URL.canParse(configured)) return null;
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
    `SELECT c.change_id, c.kind, c.customer_note, c.requested_at, c.reviewed_at, c.reviewed_by
      FROM customer_booking_changes c JOIN booking_requests r USING (request_key)
      WHERE r.reference=? ORDER BY (c.reviewed_at IS NOT NULL), c.requested_at DESC, c.change_id LIMIT 50`, [reference.toLowerCase()]
  );
  return rows;
}

export async function reviewCustomerChange(pool: Pool, reference: string, changeId: string, operator: string) {
  if (!isBookingReference(reference) || !isBookingReference(changeId)) return false;
  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE customer_booking_changes c JOIN booking_requests r USING (request_key)
      SET c.reviewed_at=UTC_TIMESTAMP(3), c.reviewed_by=?
      WHERE r.reference=? AND c.change_id=? AND c.reviewed_at IS NULL`,
    [operator, reference.toLowerCase(), changeId.toLowerCase()]
  );
  return result.affectedRows === 1;
}
