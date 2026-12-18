import { randomUUID } from "node:crypto";
import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import { localDepartureToUtc } from "../lib/booking-availability.ts";
import { isBookingReference } from "./booking-review.ts";
import { dbJson, integer, textField } from "./liveaboard-configuration.ts";
import { inLiveaboardTransaction, liveaboardId } from "./liveaboard-operations.ts";
import { activeInventory, cabinsForSailing, reservedGuests } from "./liveaboard-reservations.ts";

const value = (form: URLSearchParams, name: string) => form.get(name)?.trim() ?? "";

async function lockSailing(connection: PoolConnection, departure: string) {
  await connection.execute("SELECT departure_id FROM liveaboard_departures WHERE departure_id=? FOR UPDATE", [departure]);
  const [[sailing]] = await connection.execute<RowDataPacket[]>(
    `SELECT t.supplier_id,t.status,t.boarding_time,d.guest_capacity,DATE_FORMAT(d.starts_on,'%Y-%m-%d') AS starts_on,
      COALESCE(s.paused,0) AS paused FROM liveaboard_sailing_terms t JOIN liveaboard_departures d USING(departure_id)
      JOIN admin_suppliers a ON a.supplier_id=t.supplier_id AND a.status='active'
      LEFT JOIN liveaboard_sales_state s USING(departure_id) WHERE t.departure_id=?`, [departure]);
  return sailing;
}

export async function publishCharterRule(pool: Pool, form: URLSearchParams, operator: string) {
  const departure = value(form, "departure");
  const type = form.get("type");
  const evidence = value(form, "evidence");
  const cabins = value(form, "cabins").split(",").map(id => id.trim()).filter(Boolean).sort();
  const minimum = Number(form.get("minimum"));
  const maximum = Number(form.get("maximum"));
  const minutes = Number(form.get("hold_minutes"));
  if (!liveaboardId(departure) || !textField(evidence, 300) || form.get("verified") !== "yes" ||
    (type !== "half-charter" && type !== "full-charter") || !integer(minimum, 1, 300) || !integer(maximum, minimum, 300) ||
    !integer(minutes, 1, 10080) || cabins.some(id => !liveaboardId(id)) || new Set(cabins).size !== cabins.length ||
    (type === "half-charter" ? !cabins.length : cabins.length !== 0)) return "invalid";
  return inLiveaboardTransaction(pool, async connection => {
    const sailing = await lockSailing(connection, departure);
    if (!sailing) return "invalid";
    const [available] = await cabinsForSailing(connection, departure);
    const reserved = type === "full-charter" ? available : available.filter(cabin => cabins.includes(cabin.cabin_id));
    if (!reserved.length || (type === "half-charter" && (reserved.length !== cabins.length || reserved.length === available.length)) ||
      maximum > Math.min(sailing.guest_capacity, reserved.reduce((sum, cabin) => sum + cabin.berths_per_cabin, 0))) return "invalid";
    await connection.execute(
      `INSERT INTO liveaboard_charter_rules
       (supplier_id,departure_id,charter_type,cabin_ids,min_guests,max_guests,hold_minutes,supplier_evidence,recorded_by,recorded_at)
       VALUES (?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP(3))`,
      [sailing.supplier_id, departure, type, JSON.stringify(reserved.map(cabin => cabin.cabin_id)), minimum, maximum, minutes, evidence, operator]);
    return "saved";
  });
}

export async function changeCharterClaim(pool: Pool, form: URLSearchParams, operator: string) {
  const action = form.get("action");
  const departure = value(form, "departure");
  const inquiry = value(form, "inquiry");
  const evidence = value(form, "evidence");
  if (!liveaboardId(departure) || !isBookingReference(inquiry) || !textField(evidence, 300) ||
    (action !== "hold-charter" && action !== "confirm-charter" && action !== "release-charter")) return "invalid";
  return inLiveaboardTransaction(pool, async connection => {
    const sailing = await lockSailing(connection, departure);
    if (!sailing) return "invalid";
    const [[request]] = await connection.execute<RowDataPacket[]>(
      "SELECT charter_type,guest_count,resolution FROM liveaboard_charter_inquiries WHERE departure_id=? AND inquiry_id=? FOR UPDATE",
      [departure, inquiry]);
    if (!request || request.resolution === "declined") return "conflict";
    const now = new Date();
    const starts = localDepartureToUtc(sailing.starts_on, sailing.boarding_time);
    const [[claim]] = await connection.execute<RowDataPacket[]>(
      `SELECT claim_id,confirmed_at FROM liveaboard_charter_claims WHERE inquiry_id=? AND departure_id=?
       AND released_at IS NULL AND (confirmed_at IS NOT NULL OR expires_at>?) FOR UPDATE`, [inquiry, departure, now]);
    let id: string;
    if (action === "hold-charter") {
      if (claim || !starts || starts <= now || sailing.paused) return "conflict";
      const [[rule]] = await connection.execute<RowDataPacket[]>(
        `SELECT * FROM liveaboard_charter_rules WHERE departure_id=? AND charter_type=? AND supplier_id=?
         ORDER BY rule_id DESC LIMIT 1`, [departure, request.charter_type, sailing.supplier_id]);
      if (!rule || !integer(request.guest_count, rule.min_guests, rule.max_guests)) return "invalid";
      const wanted = dbJson<string[]>(rule.cabin_ids);
      const [active] = await activeInventory(connection, departure, now);
      if (active.some(row => row.cabin_id === null || wanted.includes(row.cabin_id)) ||
        (request.charter_type === "full-charter" && active.length) ||
        reservedGuests(active) + request.guest_count > sailing.guest_capacity) return "conflict";
      id = randomUUID();
      const expires = new Date(Math.min(starts.getTime(), now.getTime() + rule.hold_minutes * 60_000));
      await connection.execute("INSERT INTO liveaboard_charter_claims VALUES (?,?,?,?,?,?,NULL,NULL)",
        [id, inquiry, departure, rule.rule_id, request.guest_count, expires]);
      for (const cabin of wanted) await connection.execute("INSERT INTO liveaboard_charter_cabins VALUES (?,?,?)", [id, departure, cabin]);
    } else {
      if (!claim || (action === "confirm-charter" && (!starts || starts <= now || claim.confirmed_at ||
        sailing.status !== "confirmed" || form.get("guest_agreement") !== "yes"))) return "conflict";
      if (value(form, "claim") !== claim.claim_id) return "conflict";
      id = claim.claim_id;
      await connection.execute(action === "confirm-charter"
        ? "UPDATE liveaboard_charter_claims SET confirmed_at=UTC_TIMESTAMP(3) WHERE claim_id=?"
        : "UPDATE liveaboard_charter_claims SET released_at=UTC_TIMESTAMP(3) WHERE claim_id=?", [id]);
    }
    await connection.execute(
      "INSERT INTO liveaboard_charter_audit (claim_id,action,evidence,recorded_by,recorded_at) VALUES (?,?,?,?,UTC_TIMESTAMP(3))",
      [id, action === "hold-charter" ? "hold" : action === "confirm-charter" ? "confirm" : "release", evidence, operator]);
    return "saved";
  });
}

export async function readCharterOperations(pool: Pool, departure: string) {
  const [[rules], [claims], [history]] = await Promise.all([
    pool.execute<RowDataPacket[]>("SELECT * FROM liveaboard_charter_rules WHERE departure_id=? ORDER BY rule_id DESC LIMIT 30", [departure]),
    pool.execute<RowDataPacket[]>(
      `SELECT * FROM liveaboard_charter_claims WHERE departure_id=? AND released_at IS NULL
       AND (confirmed_at IS NOT NULL OR expires_at>UTC_TIMESTAMP(3))`, [departure]),
    pool.execute<RowDataPacket[]>(
      `SELECT a.*,c.inquiry_id,c.guest_count FROM liveaboard_charter_audit a JOIN liveaboard_charter_claims c USING(claim_id)
       WHERE departure_id=? ORDER BY audit_id DESC LIMIT 50`, [departure])
  ]);
  return { rules: rules.map(row => ({ ...row, cabins: dbJson<string[]>(row.cabin_ids) })), claims, history };
}
