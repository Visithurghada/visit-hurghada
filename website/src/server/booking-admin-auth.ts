import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Pool, RowDataPacket } from "mysql2/promise";

const roles = ["viewer", "reviewer", "catalog-editor", "pricing-editor", "availability-editor", "supplier-editor", "administrator"] as const;
export type AdminRole = typeof roles[number];
export const canReadBookings = (role: AdminRole) => role === "viewer" || role === "reviewer" || role === "administrator";
export const canDecideBookings = (role: AdminRole) => role === "reviewer" || role === "administrator";
export const canEditProducts = (role: AdminRole) => role === "catalog-editor" || role === "administrator";

export const canEditPricing = (role: AdminRole) => role === "pricing-editor" || role === "administrator";
export const canApprovePricing = (role: AdminRole) => role === "administrator";

export const canEditAvailability = (role: AdminRole) => role === "availability-editor" || role === "administrator";
export const canReadAvailability = (role: AdminRole) => role === "reviewer" || canEditAvailability(role);

export const canEditSuppliers = (role: AdminRole) => role === "supplier-editor" || role === "administrator";
export const canManageSupplierCosts = (role: AdminRole) => role === "administrator";

export const adminHeaders = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "same-origin",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
};

export function adminResponse(status: number, message: string | null, location?: string) {
  return new Response(message, { status, headers: location ? { ...adminHeaders, Location: location } : adminHeaders });
}
interface Account {
  id: string;
  role: AdminRole;
  salt: string;
  passwordHash: string;
}

const deriveKey = promisify(scrypt);
const digest = (value: string) => createHash("sha256").update(value).digest();
const credentialHash = (account: Account) => digest(`${account.salt}:${account.passwordHash}`);
export const adminCookie = "__Host-vh-booking-admin";
export const sessionSeconds = 2 * 60 * 60;
const limits = new Map<string, number>();
let windowEnds = 0;
let loginAttempts = 0;

export function loadAdminConfig() {
  if (process.env.BOOKING_ADMIN_ENABLED !== "1") return null;
  try {
    const origin = new URL(process.env.BOOKING_ADMIN_ORIGIN ?? "");
    if (origin.protocol !== "https:" || origin.origin !== process.env.BOOKING_ADMIN_ORIGIN) return null;
    const input: unknown = JSON.parse(process.env.BOOKING_ADMIN_ACCOUNTS ?? "[]");
    if (!Array.isArray(input) || input.length === 0 || input.length > 50) return null;
    const accounts = new Map<string, Account>();
    for (const account of input) {
      if (!account || typeof account.id !== "string" || !/^[a-z0-9][a-z0-9._-]{0,63}$/.test(account.id)
        || !roles.includes(account.role)
        || typeof account.salt !== "string" || !/^[a-f0-9]{32,64}$/.test(account.salt)
        || typeof account.passwordHash !== "string" || !/^[a-f0-9]{128}$/.test(account.passwordHash)
        || accounts.has(account.id)) return null;
      accounts.set(account.id, account);
    }
    return { origin: origin.origin, accounts };
  } catch {
    return null;
  }
}

export function allowAdminLogin(address: string) {
  const now = Date.now();
  if (now >= windowEnds) {
    limits.clear();
    loginAttempts = 0;
    windowEnds = now + 60_000;
  }
  if (loginAttempts >= 64) return false;
  const count = limits.get(address) ?? 0;
  if (count >= 8) return false;
  limits.set(address, count + 1);
  loginAttempts++;
  return true;
}

export async function createAdminSession(pool: Pool, accounts: Map<string, Account>, id: string, password: string) {
  if (id.length > 64 || password.length === 0 || password.length > 256) return null;
  const account = accounts.get(id);
  const supplied = (await deriveKey(password, Buffer.from(account?.salt ?? "0".repeat(32), "hex"), 64)) as Buffer;
  const matches = timingSafeEqual(supplied, Buffer.from(account?.passwordHash ?? "0".repeat(128), "hex"));
  if (!account || !matches) return null;

  const token = randomBytes(32).toString("base64url");
  await pool.execute("DELETE FROM booking_admin_sessions WHERE expires_at <= UTC_TIMESTAMP(3)");
  await pool.execute(
    "INSERT INTO booking_admin_sessions (token_hash, operator_id, credential_hash, expires_at) VALUES (?, ?, ?, TIMESTAMPADD(SECOND, ?, UTC_TIMESTAMP(3)))",
    [digest(token), account.id, credentialHash(account), sessionSeconds]
  );
  return token;
}

export async function getAdminSession(pool: Pool, accounts: Map<string, Account>, token: string | undefined) {
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const [rows] = await pool.execute<RowDataPacket[]>(
    "SELECT operator_id, credential_hash FROM booking_admin_sessions WHERE token_hash = ? AND expires_at > UTC_TIMESTAMP(3)",
    [digest(token)]
  );
  const row = rows[0];
  const account = row && accounts.get(row.operator_id);
  if (!account || !timingSafeEqual(row.credential_hash, credentialHash(account))) return null;
  return { id: account.id, role: account.role, csrf: digest("csrf:" + token).toString("hex") };
}

export async function deleteAdminSession(pool: Pool, token: string) {
  await pool.execute("DELETE FROM booking_admin_sessions WHERE token_hash = ?", [digest(token)]);
}

export function validAdminCsrf(expected: string, value: string) {
  return /^[a-f0-9]{64}$/.test(value) && timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(value, "hex"));
}

export async function readAdminForm(request: Request, maximumBytes = 4096) {
  if (request.headers.get("content-type")?.split(";", 1)[0] !== "application/x-www-form-urlencoded") return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
      size += value.byteLength;
      if (size > maximumBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
}
