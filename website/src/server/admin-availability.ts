import { hostingerPaymentRehearsalEnabled } from "./payment-mode.ts";
import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import {
  addCalendarDays, getLocalDate, getSchedule, getWeekday, localDepartureToUtc, type BookingMode
} from "../lib/booking-availability.ts";
import { checkoutDependencies } from "../lib/checkout-dependencies.ts";
import type { PendingBookingRequest } from "./booking-request-intake.ts";

export const inventoryEnabled = () => hostingerPaymentRehearsalEnabled() ||
  (!process.env.VH_HOSTINGER_BOOKING_RUNTIME && process.env.BOOKING_INVENTORY_ENABLED === "1");

type Day = [product: string, mode: BookingMode, date: string];
type Slot = [...Day, departure: string];
type Departure = { capacity: number; minimum_party: number; cutoff_hours: number };
type Edit = { action: "block" | "unblock" | "manual" | "capacity"; revision: number; source: string;
  departure: string; returnDate: string | null; settings: Departure };

const rehearsalProducts = new Set(["11809", "3072"]);
export function rehearsalAvailabilityProduct(product: string, mode: BookingMode) {
  return rehearsalProducts.has(product) && mode === "shared";
}

const dayKey = "product_id = ? AND booking_mode = ? AND travel_date = ?";
const selection = (field: string) => `JSON_VALUE(r.payload, '$.draft.experience.${field}')`;
const departureValue = "JSON_VALUE(r.payload, '$.quotation.departure')";
const party = ["adults", "children", "infants"].map(group =>
  `COALESCE(CAST(${selection("participants." + group)} AS UNSIGNED), 0)`).join(" + ");

async function lockDay(connection: PoolConnection, day: Day) {
  await connection.execute(
    `INSERT INTO admin_availability_days (product_id, booking_mode, travel_date) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE revision = revision`, day);
  const [[row]] = await connection.execute<RowDataPacket[]>(
    `SELECT blocked, revision FROM admin_availability_days WHERE ${dayKey} FOR UPDATE`, day);
  return row as RowDataPacket & { revision: number; blocked: number };
}

async function allocated(connection: PoolConnection, slot: Slot) {
  const [[row]] = await connection.execute<RowDataPacket[]>(
    `SELECT COALESCE(SUM(${party}), 0) AS guests
     FROM experience_booking_decisions d JOIN booking_requests r USING (request_key)
     WHERE d.decision = 'approved' AND ${selection("tourId")} = ? AND ${selection("mode")} = ?
       AND ${selection("date")} = ? AND ${departureValue} = ?`, slot);
  return Number(row.guests);
}

export async function checkInventoryForApproval(connection: PoolConnection,
  request: Extract<PendingBookingRequest, { product: "experience" }>, quoteTime?: Date) {
  const { tourId, mode, date, participants } = request.draft.experience;
  const day: Day = [tourId, mode, date];
  // The reviewer owns this day lock until the decision commits. All capacity edits take
  // the same lock, and READ COMMITTED lets the allocation query see the previous winner.
  const rehearsal = hostingerPaymentRehearsalEnabled();
  const state = rehearsal
    ? (await connection.execute<RowDataPacket[]>(
      `SELECT blocked, revision FROM admin_availability_days WHERE ${dayKey} FOR UPDATE`, day))[0][0]
    : await lockDay(connection, day);
  if (rehearsal) {
    if (!state || !rehearsalAvailabilityProduct(tourId, mode)) return "inventory-blocked";
    const [[seed]] = await connection.execute<RowDataPacket[]>(
      `SELECT operator_id, JSON_VALUE(change_data, '$.source') AS source
       FROM admin_availability_audit WHERE ${dayKey} AND revision = 1`, day);
    if (seed?.operator_id !== "synthetic-commercial-fixture" || !/^REHEARSAL-COMMERCIAL-/.test(seed.source ?? ""))
      return "inventory-blocked";
  }
  if (state.blocked) return "inventory-blocked";
  const departure = request.quotation.departure;
  if (!departure) return rehearsal ? "inventory-blocked" : undefined;
  const slot: Slot = [...day, departure];
  const [[capacity]] = await connection.execute<(Departure & RowDataPacket)[]>(
    `SELECT capacity, minimum_party, cutoff_hours FROM admin_availability_departures
     WHERE ${dayKey} AND departure = ? AND capacity IS NOT NULL FOR UPDATE`, slot);
  if (!capacity) return rehearsal ? "inventory-blocked" : undefined;
  const departureAt = localDepartureToUtc(date, departure, checkoutDependencies.policies.timezone);
  if (!departureAt || departureAt.getTime() <= (quoteTime ?? new Date()).getTime() + capacity.cutoff_hours * 3600000) {
    return "inventory-cutoff";
  }
  const guests = participants.adults + participants.children + participants.infants;
  if (guests < capacity.minimum_party) return "inventory-minimum";
  if (guests + await allocated(connection, slot) > capacity.capacity) return "inventory-full";
}

export function parseAvailabilityEdit(day: Day, form: URLSearchParams, now = new Date()): Edit | null {
  const [product, mode, date] = day;
  const config = Object.hasOwn(checkoutDependencies.tours, product) && checkoutDependencies.tours[product];
  const weekday = getWeekday(date);
  const today = getLocalDate(now, checkoutDependencies.policies.timezone);
  const action = form.get("action");
  const source = form.get("source")?.trim() ?? "";
  const version = form.get("revision") ?? "";
  if (!config || !config[mode].enabled || !weekday || date < today || date > addCalendarDays(today, 730)
    || !/^\d{1,9}$/.test(version) || source.length < 3 || source.length > 300
    || (action !== "block" && action !== "unblock" && action !== "manual" && action !== "capacity")) return null;

  const departure = form.get("departure") ?? "";
  const returnDate = form.get("return_date") || null;
  const settings = { capacity: 0, minimum_party: 0, cutoff_hours: 0 };
  if (action === "manual" || action === "capacity") {
    if (returnDate && (!getWeekday(returnDate) || returnDate < date || returnDate > addCalendarDays(date, 90))) return null;
    if (!localDepartureToUtc(date, departure, checkoutDependencies.policies.timezone)) return null;
  }
  if (action === "capacity") {
    const schedule = getSchedule(config, mode);
    if (config.inquiryOnly || !schedule?.operatingDays.includes(weekday) || !schedule.departureTimes.includes(departure)
      || !localDepartureToUtc(date, departure, schedule.timezone)) return null;
    for (const key of ["capacity", "minimum_party", "cutoff_hours"] as const) {
      const value = form.get(key) ?? "";
      if (!/^\d{1,3}$/.test(value)) return null;
      settings[key] = Number(value);
    }
    if (!settings.minimum_party || settings.minimum_party > settings.capacity) return null;
  }
  return { action, revision: Number(version), source, departure, returnDate: action === "manual" || action === "capacity" ? returnDate : null, settings };
}

export async function saveAvailability(pool: Pool, day: Day, edit: Edit, operatorId: string) {
  const connection = await pool.getConnection();
  try {
    await connection.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
    await connection.beginTransaction();
    const rehearsal = hostingerPaymentRehearsalEnabled();
    if (rehearsal && (!rehearsalAvailabilityProduct(day[0], day[1]) ||
        !/^REHEARSAL-[A-Z0-9-]{1,100}$/.test(edit.source) || edit.returnDate !== null)) return "rehearsal-scope";
    const current = rehearsal
      ? (await connection.execute<RowDataPacket[]>(
        `SELECT blocked, revision FROM admin_availability_days WHERE ${dayKey} FOR UPDATE`, day))[0][0]
      : await lockDay(connection, day);
    if (rehearsal) {
      // Only a pre-seeded, explicitly synthetic day can be edited. The lock makes
      // the provenance and revision checks part of the same transaction.
      if (!current) return "rehearsal-scope";
      const [[seed]] = await connection.execute<RowDataPacket[]>(
        `SELECT operator_id, JSON_VALUE(change_data, '$.source') AS source
          FROM admin_availability_audit WHERE ${dayKey} AND revision = 1`, day);
      if (seed?.operator_id !== "synthetic-commercial-fixture" ||
          !/^REHEARSAL-COMMERCIAL-/.test(seed.source ?? "")) return "rehearsal-scope";
      if (edit.action === "capacity" || edit.action === "manual") {
        const [[departure]] = await connection.execute<RowDataPacket[]>(
          `SELECT departure FROM admin_availability_departures WHERE ${dayKey} AND departure = ? FOR UPDATE`,
          [...day, edit.departure]);
        if (!departure) return "rehearsal-scope";
      }
    }
    if (!current || current.revision !== edit.revision) return "stale";
    const slot: Slot = [...day, edit.departure];
    if (edit.action === "capacity" || edit.action === "manual") {
      const { capacity, minimum_party, cutoff_hours } = edit.settings;
      const authoritative = edit.action === "capacity";
      if (authoritative && capacity < await allocated(connection, slot)) return "allocated";
      await connection.execute(
        `INSERT INTO admin_availability_departures
         (product_id, booking_mode, travel_date, departure, capacity, minimum_party, cutoff_hours, return_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE capacity = VALUES(capacity), minimum_party = VALUES(minimum_party),
         cutoff_hours = VALUES(cutoff_hours), return_date = VALUES(return_date)`, [
          ...slot, ...(authoritative ? [capacity, minimum_party, cutoff_hours] : [null, null, null]), edit.returnDate
        ]);
    }
    const blocked = edit.action === "block" || (edit.action !== "unblock" && Boolean(current.blocked));
    await connection.execute(
      `UPDATE admin_availability_days SET revision = revision + 1, blocked = ? WHERE ${dayKey}`, [blocked, ...day]);
    await connection.execute(
      `INSERT INTO admin_availability_audit
       (product_id, booking_mode, travel_date, revision, operator_id, occurred_at, change_data)
       VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP(3), ?)`,
      [...day, current.revision + 1, operatorId, JSON.stringify(edit)]);
    await connection.commit();
    return "saved";
  } finally {
    try {
      await connection.rollback();
    } finally {
      connection.release();
    }
  }
}

interface DayRow extends RowDataPacket {
  product_id: string;
  booking_mode: BookingMode;
  travel_date: string;
  blocked: number;
  revision: number;
  departure: string | null;
  capacity: number | null;
  minimum_party: number | null;
  cutoff_hours: number | null;
  return_date: string | null;
}
interface AuditEntry extends RowDataPacket {
  revision: number;
  operator_id: string;
  occurred_at: Date;
  action: Edit["action"];
  source: string;
}

export async function listAvailabilityAudit(pool: Pool, day: Day) {
  const [rows] = await pool.execute<AuditEntry[]>(
    `SELECT revision, operator_id, occurred_at, JSON_VALUE(change_data, '$.action') AS action,
       JSON_VALUE(change_data, '$.source') AS source
     FROM admin_availability_audit WHERE ${dayKey} ORDER BY revision DESC LIMIT 10`, day);
  return rows;
}

interface Counts extends RowDataPacket {
  product_id: string;
  booking_mode: BookingMode;
  travel_date: string;
  departure: string | null;
  pending: number;
  confirmed: number;
  allocated: number;
}

interface TransferLeg extends Counts {
  route_from: string;
  route_to: string;
  vehicle: string;
}

export async function loadAvailability(pool: Pool, start: string, end: string, products: string[], transfers: boolean) {
  const range = [start, end];
  const filter = products.length ? `IN (${products.map(() => "?").join(",")})` : "IS NULL";
  const connection = await pool.getConnection();
  try {
    await connection.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY");
    await connection.beginTransaction();
    const [days] = await connection.execute<DayRow[]>(
      `SELECT d.product_id, d.booking_mode, DATE_FORMAT(d.travel_date, '%Y-%m-%d') AS travel_date,
        d.blocked, d.revision, departure, capacity, minimum_party, cutoff_hours,
        DATE_FORMAT(return_date, '%Y-%m-%d') AS return_date
       FROM admin_availability_days d LEFT JOIN admin_availability_departures USING (product_id, booking_mode, travel_date)
       WHERE d.travel_date BETWEEN ? AND ? AND d.product_id ${filter} AND d.revision > 0
       ORDER BY d.travel_date, d.product_id, d.booking_mode, departure`, [...range, ...products]);
    const [bookings] = await connection.execute<Counts[]>(
      `SELECT ${selection("tourId")} AS product_id, ${selection("mode")} AS booking_mode,
        ${selection("date")} AS travel_date, ${departureValue} AS departure,
        COUNT(CASE WHEN d.decision IS NULL THEN 1 END) AS pending,
        COUNT(CASE WHEN d.decision = 'approved' THEN 1 END) AS confirmed,
        COALESCE(SUM(CASE WHEN d.decision = 'approved' THEN ${party} ELSE 0 END), 0) AS allocated
       FROM booking_requests r LEFT JOIN experience_booking_decisions d USING (request_key)
       WHERE ${selection("date")} BETWEEN ? AND ? AND ${selection("tourId")} ${filter}
        AND (d.decision IS NULL OR d.decision = 'approved')
       GROUP BY product_id, booking_mode, travel_date, departure`, [...range, ...products]);
    const [transferLegs] = transfers ? await connection.execute<TransferLeg[]>(
      `SELECT leg AS product_id, 'private' AS booking_mode, LEFT(local_time, 10) AS travel_date,
        SUBSTRING(local_time, 12, 5) AS departure, vehicle,
        CASE leg WHEN 'Outbound' THEN departure_place ELSE arrival_place END AS route_from,
        CASE leg WHEN 'Outbound' THEN arrival_place ELSE departure_place END AS route_to,
        COUNT(CASE WHEN decision IS NULL THEN 1 END) AS pending,
        COUNT(CASE WHEN decision = 'approved' THEN 1 END) AS confirmed, 0 AS allocated
       FROM (
         SELECT CASE legs.leg WHEN 'Outbound' THEN JSON_VALUE(r.payload, '$.draft.transfer.outbound.dateTime')
             ELSE JSON_VALUE(r.payload, '$.draft.transfer.returning.dateTime') END AS local_time,
           legs.leg, d.decision, JSON_VALUE(r.payload, '$.draft.transfer.vehicle') AS vehicle,
           JSON_VALUE(r.payload, '$.draft.transfer.from') AS departure_place,
           JSON_VALUE(r.payload, '$.draft.transfer.to') AS arrival_place
         FROM booking_requests r LEFT JOIN transfer_booking_decisions d USING (request_key)
         CROSS JOIN (SELECT 'Outbound' AS leg UNION ALL SELECT 'Return') legs
         WHERE JSON_VALUE(r.payload, '$.product') = 'transfer' AND (d.decision IS NULL OR d.decision = 'approved')
       ) AS schedule
       WHERE LEFT(local_time, 10) BETWEEN ? AND ?
       GROUP BY product_id, booking_mode, travel_date, departure, vehicle, route_from, route_to
       ORDER BY travel_date, departure`, range) : [[]];
    return { days, bookings, transferLegs };
  } finally {
    try {
      await connection.rollback();
    } finally {
      connection.release();
    }
  }
}
