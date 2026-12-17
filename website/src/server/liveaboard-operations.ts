import { createHash, randomUUID } from "node:crypto";
import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import { localDepartureToUtc } from "../lib/booking-availability.ts";
import { isBookingReference } from "./booking-review.ts";
import { dbJson, liveaboardEnabled, textField } from "./liveaboard-configuration.ts";
import { activeInventory, cabinsForSailing } from "./liveaboard-reservations.ts";

type Result = "saved" | "invalid" | "conflict" | "forbidden";
type Schedule = { starts: string; returns: string; boarding: string; from: string; to: string; itinerary: string[] };
type Impact = { holds: number; bookings: number; charters: number; earlierThanBalance: number };

export async function inLiveaboardTransaction(pool: Pool, action: (connection: PoolConnection) => Promise<Result>) {
  if (!liveaboardEnabled()) return "forbidden";
  const connection = await pool.getConnection();
  try {
    await connection.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
    await connection.beginTransaction();
    const result = await action(connection);
    if (result === "saved") await connection.commit();
    return result;
  } finally { try { await connection.rollback(); } finally { connection.release(); } }
}

export const liveaboardId = (id: string) => /^[a-z0-9][a-z0-9-]{0,62}$/.test(id);
const value = (form: URLSearchParams, name: string) => form.get(name)?.trim() ?? "";

function readSchedule(form: URLSearchParams) {
  const starts = value(form, "starts");
  const returns = value(form, "returns");
  const boarding = value(form, "boarding");
  const from = value(form, "from");
  const to = value(form, "to");
  const itinerary = value(form, "itinerary").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (!validSchedule({ starts, returns, boarding, from, to, itinerary })) return null;
  return { starts, returns, boarding, from, to, itinerary };
}

function validSchedule(schedule: Schedule) {
  const boarding = localDepartureToUtc(schedule.starts, schedule.boarding);
  return !!boarding && boarding > new Date() && schedule.starts < schedule.returns &&
    localDepartureToUtc(schedule.returns, "12:00") !== null && textField(schedule.from, 120) && textField(schedule.to, 120) &&
    schedule.itinerary.length > 0 && schedule.itinerary.length <= 40 && schedule.itinerary.every(stop => textField(stop, 250));
}

async function currentSchedule(connection: PoolConnection, departure: string) {
  const [[row]] = await connection.execute<RowDataPacket[]>(
    `SELECT d.vessel_id, DATE_FORMAT(d.starts_on,'%Y-%m-%d') AS starts, DATE_FORMAT(d.returns_on,'%Y-%m-%d') AS returns_on,
     t.boarding_time,t.departure_port,t.arrival_port,d.route
     FROM liveaboard_departures d JOIN liveaboard_sailing_terms t USING (departure_id) WHERE d.departure_id=?`, [departure]);
  if (!row) return null;
  const details: Schedule = { starts: row.starts, returns: row.returns_on, boarding: row.boarding_time,
    from: row.departure_port, to: row.arrival_port, itinerary: dbJson(row.route) };
  return { vessel: String(row.vessel_id), details };
}

async function lockSchedule(connection: PoolConnection, departure: string) {
  const current = await currentSchedule(connection, departure);
  if (!current) return null;
  // Same vessel-before-sailing order as registration. A booking takes its own row before the sailing
  // lock; sailing amendments inspect confirmed bookings without locking individual booking rows.
  await connection.execute("SELECT vessel_id FROM liveaboard_vessels WHERE vessel_id=? FOR UPDATE", [current.vessel]);
  await connection.execute("SELECT departure_id FROM liveaboard_departures WHERE departure_id=? FOR UPDATE", [departure]);
  return currentSchedule(connection, departure);
}

async function assess(connection: PoolConnection, departure: string, vessel: string, proposed: Schedule) {
  const [[overlap]] = await connection.execute<RowDataPacket[]>(
    `SELECT departure_id FROM liveaboard_departures WHERE vessel_id=? AND departure_id<>?
     AND starts_on<=? AND returns_on>=? LIMIT 1`, [vessel, departure, proposed.returns, proposed.starts]);
  const [booked] = await connection.execute<RowDataPacket[]>(
    `SELECT h.hold_id,r.confirmed_at,p.balance_due FROM liveaboard_inventory_holds h
     LEFT JOIN liveaboard_reservation_links r USING(departure_id,hold_id) LEFT JOIN booking_payment_terms p USING(request_key)
     WHERE h.departure_id=? AND h.released_at IS NULL AND (r.confirmed_at IS NOT NULL OR h.expires_at>UTC_TIMESTAMP(3))
     ORDER BY h.hold_id`, [departure]);
  const [charters] = await connection.execute<RowDataPacket[]>(
    `SELECT claim_id FROM liveaboard_charter_claims WHERE departure_id=? AND released_at IS NULL
     AND (confirmed_at IS NOT NULL OR expires_at>UTC_TIMESTAMP(3)) ORDER BY claim_id`, [departure]);
  const boarding = localDepartureToUtc(proposed.starts, proposed.boarding);
  const impact: Impact = {
    holds: booked.filter(row => !row.confirmed_at).length,
    bookings: booked.filter(row => row.confirmed_at).length,
    charters: charters.length,
    earlierThanBalance: booked.filter(row => row.balance_due && boarding && row.balance_due > boarding).length
  };
  const fingerprint = createHash("sha256").update(JSON.stringify([booked, charters])).digest("hex");
  return { overlap, impact, fingerprint };
}

export async function amendSailing(pool: Pool, form: URLSearchParams, operator: string, approver: boolean) {
  const departure = value(form, "departure");
  const action = form.get("action");
  const evidence = value(form, "evidence");
  if (!liveaboardId(departure) || !textField(evidence, 300)) return "invalid";
  if (action !== "propose-sailing-amendment" && !approver) return "forbidden";
  return inLiveaboardTransaction(pool, async connection => {
    const current = await lockSchedule(connection, departure);
    if (!current) return "invalid";
    if (action === "propose-sailing-amendment") {
      const proposed = readSchedule(form);
      if (!proposed || JSON.stringify(current.details) === JSON.stringify(proposed)) return "invalid";
      const { overlap, impact, fingerprint } = await assess(connection, departure, current.vessel, proposed);
      if (overlap) return "conflict";
      await connection.execute(
        `INSERT INTO liveaboard_sailing_amendments
        (amendment_id,departure_id,before_details,after_details,impact,impact_hash,supplier_evidence,proposed_by,proposed_at,status)
        VALUES (?,?,?,?,?,?,?,?,UTC_TIMESTAMP(3),'pending')`,
        [randomUUID(), departure, JSON.stringify(current.details), JSON.stringify(proposed), JSON.stringify(impact), fingerprint, evidence, operator]);
      return "saved";
    }
    const amendment = value(form, "amendment");
    if (!isBookingReference(amendment) || (action !== "approve-sailing-amendment" && action !== "reject-sailing-amendment")) return "invalid";
    const [[proposal]] = await connection.execute<RowDataPacket[]>(
      "SELECT * FROM liveaboard_sailing_amendments WHERE departure_id=? AND amendment_id=? FOR UPDATE", [departure, amendment]);
    if (!proposal || proposal.status !== "pending") return "conflict";
    if (proposal.proposed_by === operator) return "forbidden";
    const approve = action === "approve-sailing-amendment";
    if (approve) {
      const proposed = dbJson<Schedule>(proposal.after_details);
      if (!validSchedule(proposed) || JSON.stringify(current.details) !== JSON.stringify(dbJson(proposal.before_details))) return "conflict";
      const { overlap, impact, fingerprint } = await assess(connection, departure, current.vessel, proposed);
      if (overlap || fingerprint !== proposal.impact_hash || impact.holds || impact.charters || impact.earlierThanBalance) return "conflict";
      if (impact.bookings && form.get("guest_agreement") !== "yes") return "invalid";
      await connection.execute("UPDATE liveaboard_departures SET starts_on=?,returns_on=?,route=? WHERE departure_id=?",
        [proposed.starts, proposed.returns, JSON.stringify(proposed.itinerary), departure]);
      await connection.execute("UPDATE liveaboard_sailing_terms SET boarding_time=?,departure_port=?,arrival_port=? WHERE departure_id=?",
        [proposed.boarding, proposed.from, proposed.to, departure]);
    }
    await connection.execute(`UPDATE liveaboard_sailing_amendments SET status=?,decided_by=?,decided_at=UTC_TIMESTAMP(3),decision_evidence=?
      WHERE amendment_id=?`, [approve ? "approved" : "rejected", operator, evidence, amendment]);
    return "saved";
  });
}

export async function amendLiveaboardBooking(pool: Pool, form: URLSearchParams, operator: string) {
  const reference = value(form, "reference");
  const departure = value(form, "departure");
  const evidence = value(form, "evidence");
  const change = value(form, "change");
  const action = form.get("action");
  if (!liveaboardId(departure) || !isBookingReference(reference) || !textField(evidence, 300) ||
    (change && !isBookingReference(change)) || (action !== "reassign-cabin" && action !== "cancel-liveaboard") ||
    form.get("guest_agreement") !== "yes") return "invalid";
  return inLiveaboardTransaction(pool, async connection => {
    const [[booking]] = await connection.execute<RowDataPacket[]>("SELECT request_key FROM booking_requests WHERE reference=? FOR UPDATE", [reference]);
    if (!booking) return "invalid";
    await connection.execute("SELECT departure_id FROM liveaboard_departures WHERE departure_id=? FOR UPDATE", [departure]);
    const [[hold]] = await connection.execute<RowDataPacket[]>(
      `SELECT h.hold_id,h.released_at,l.confirmed_at FROM liveaboard_reservation_links l
      JOIN liveaboard_inventory_holds h USING(departure_id,hold_id) WHERE l.request_key=? AND l.departure_id=? FOR UPDATE`,
      [booking.request_key, departure]);
    if (!hold || !hold.confirmed_at || hold.released_at) return "conflict";
    const kind = action === "reassign-cabin" ? "modify" : "cancel";
    if (change) {
      // Acknowledgement and approval are distinct. Previously acknowledged requests can still be resolved once.
      const [[request]] = await connection.execute<RowDataPacket[]>(
        `SELECT c.change_id FROM customer_booking_changes c LEFT JOIN liveaboard_booking_amendments a ON a.customer_change_id=c.change_id
        WHERE c.change_id=? AND c.request_key=? AND c.kind=? AND a.amendment_id IS NULL FOR UPDATE`, [change, booking.request_key, kind]);
      if (!request) return "conflict";
    }
    const id = randomUUID();
    let before: object = { status: "confirmed" };
    let after: object = { status: "cancelled" };
    if (kind === "modify") {
      const from = value(form, "from_cabin");
      const to = value(form, "to_cabin");
      if (!liveaboardId(from) || !liveaboardId(to) || from === to) return "invalid";
      const [cabins] = await cabinsForSailing(connection, departure);
      const oldCabin = cabins.find(cabin => cabin.cabin_id === from);
      const target = cabins.find(cabin => cabin.cabin_id === to);
      const now = new Date();
      const [active] = await activeInventory(connection, departure, now);
      const allocation = active.find(row => row.hold_id === hold.hold_id && row.cabin_id === from);
      const occupants = active.filter(row => row.cabin_id === to);
      if (!oldCabin || !target || !allocation || active.some(row => row.cabin_id === null) ||
        oldCabin.category_id !== target.category_id || occupants.some(row => row.hold_id === hold.hold_id) ||
        (allocation.sharing_group === "exclusive" ? occupants.length > 0 :
          target.sharing === "private" || (target.sharing === "compatible" && allocation.sharing_group === "any") ||
          occupants.some(row => row.sharing_group !== allocation.sharing_group)) ||
        Number(allocation.berths) + occupants.reduce((sum, row) => sum + Number(row.berths), 0) > target.berths_per_cabin) return "conflict";
      await connection.execute(
        "UPDATE liveaboard_hold_allocations SET cabin_id=? WHERE departure_id=? AND hold_id=? AND cabin_id=?", [to, departure, hold.hold_id, from]);
      before = { cabin: from, guests: allocation.guests, group: allocation.sharing_group };
      after = { cabin: to, guests: allocation.guests, group: allocation.sharing_group };
    } else {
      const current = await currentSchedule(connection, departure);
      if (!current) return "conflict";
      const [assignments] = await connection.execute<RowDataPacket[]>(
        "SELECT cabin_id FROM liveaboard_hold_allocations WHERE departure_id=? AND hold_id=? ORDER BY cabin_id", [departure, hold.hold_id]);
      before = { status: "confirmed", schedule: current.details, cabins: assignments.map(assignment => assignment.cabin_id) };
      await connection.execute("UPDATE liveaboard_inventory_holds SET released_at=UTC_TIMESTAMP(3) WHERE departure_id=? AND hold_id=?",
        [departure, hold.hold_id]);
    }
    await connection.execute(
      "INSERT INTO liveaboard_booking_amendments VALUES (?,?,?,?,?,?,?,?,UTC_TIMESTAMP(3))",
      [id, booking.request_key, change || null, kind === "modify" ? "cabin" : "cancel", JSON.stringify(before), JSON.stringify(after), evidence, operator]);
    if (kind === "cancel") await connection.execute("INSERT INTO liveaboard_booking_cancellations VALUES (?,?)", [booking.request_key, id]);
    if (change) {
      await connection.execute(
        "UPDATE customer_booking_changes SET reviewed_at=COALESCE(reviewed_at,UTC_TIMESTAMP(3)),reviewed_by=COALESCE(reviewed_by,?) WHERE change_id=?",
        [operator, change]);
    }
    return "saved";
  });
}

export async function readSailingOperations(pool: Pool, departure: string) {
  const [[amendments], [bookings]] = await Promise.all([
    pool.execute<RowDataPacket[]>("SELECT * FROM liveaboard_sailing_amendments WHERE departure_id=? ORDER BY proposed_at DESC LIMIT 50", [departure]),
    pool.execute<RowDataPacket[]>(`SELECT a.*,r.reference
      FROM liveaboard_booking_amendments a JOIN liveaboard_reservation_links l USING(request_key)
      JOIN booking_requests r USING(request_key) WHERE l.departure_id=? ORDER BY decided_at DESC LIMIT 100`, [departure])
  ]);
  return { amendments: amendments.map(row => ({ ...row, impact: dbJson<Impact>(row.impact), after_details: dbJson<Schedule>(row.after_details) })),
    bookings };
}
