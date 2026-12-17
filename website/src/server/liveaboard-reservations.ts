import { createHash, randomUUID } from "node:crypto";
import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { localDepartureToUtc } from "../lib/booking-availability.ts";
import { normalizeRequiredBookingContact } from "../lib/booking-draft.ts";
import type { PendingBookingRequest } from "./booking-request-intake.ts";
import { dbJson, integer, liveaboardEnabled, textField, type RateTerms, type SailingInput, type Sharing } from "./liveaboard-configuration.ts";

const productId = "11911";
type ShareGroup = "any" | "women" | "men";
type Allocation = { cabin: string; guests: number; berths: number; group: ShareGroup | "exclusive" };
type CabinRow = RowDataPacket & {
  cabin_id: string; category_id: string; deck: string; sharing: Sharing; berths_per_cabin: number;
};
type ActiveRow = RowDataPacket & {
  hold_id: string; guest_count: number; cabin_id: string | null; guests: number | null;
  berths: number | null; sharing_group: Allocation["group"] | null;
};
type SailingRow = RowDataPacket & {
  departure_id: string; vessel_id: string; vessel_name: string; starts_on: string; returns_on: string;
  route: string | string[]; guest_capacity: number; supplier_id: string; minimum_guests: number; hold_minutes: number;
  departure_port: string; arrival_port: string; boarding_time: string; status: "open" | "confirmed";
  cancellation_terms: string; rate_terms: RateTerms | string; sales_paused: number;
};

export interface LiveaboardSnapshot {
  departureId: string; holdId: string; vessel: string; supplier: string; endsOn: string;
  departurePort: string; arrivalPort: string; itinerary: string[]; cancellation: string;
  cabinCategory: string; allocations: Allocation[]; passengers: string[];
  charges: { label: string; minor: number }[];
  expiresAt: string;
}

const safeId = (value: string) => /^[a-z0-9][a-z0-9-]{0,62}$/.test(value);

export async function saveVessel(pool: Pool, form: URLSearchParams) {
  const id = form.get("vessel")?.trim() ?? "";
  const name = form.get("name")?.trim() ?? "";
  const specifications = form.get("specifications")?.trim() ?? "";
  if (!liveaboardEnabled() || !safeId(id) || !textField(name, 160) || !textField(specifications, 1500)) return "invalid";
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute("INSERT INTO liveaboard_vessels VALUES (?,?) ON DUPLICATE KEY UPDATE vessel_name = VALUES(vessel_name)", [id, name]);
    await connection.execute("INSERT INTO liveaboard_vessel_profiles VALUES (?,?) ON DUPLICATE KEY UPDATE specifications = VALUES(specifications)",
      [id, JSON.stringify({ notes: specifications })]);
    await connection.commit();
    return "saved";
  } finally { try { await connection.rollback(); } finally { connection.release(); } }
}

export async function createSailing(pool: Pool, sailing: SailingInput, operator: string) {
  if (!liveaboardEnabled()) return "invalid";
  const start = localDepartureToUtc(sailing.startsOn, sailing.boarding);
  if (!start || start <= new Date()) return "invalid";
  const connection = await pool.getConnection();
  try {
    await connection.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
    await connection.beginTransaction();
    const [[vessel]] = await connection.execute<RowDataPacket[]>(
      "SELECT vessel_id FROM liveaboard_vessels WHERE vessel_id = ? FOR UPDATE", [sailing.vessel]);
    const [[supplier]] = await connection.execute<RowDataPacket[]>(
      "SELECT supplier_id FROM admin_suppliers WHERE supplier_id = ? AND status = 'active'", [sailing.supplier]);
    if (!vessel || !supplier) return "invalid";
    // Dates are inclusive because the existing itinerary model has no arrival time to prove a same-day turnaround.
    const [[overlap]] = await connection.execute<RowDataPacket[]>(
      "SELECT departure_id FROM liveaboard_departures WHERE vessel_id = ? AND starts_on <= ? AND returns_on >= ? LIMIT 1",
      [sailing.vessel, sailing.returnsOn, sailing.startsOn]);
    if (overlap) return "conflict";
    await connection.execute("INSERT INTO liveaboard_departures VALUES (?,?,?,?,?,?,?,?)", [
      sailing.id, sailing.vessel, productId, sailing.startsOn, sailing.returnsOn, JSON.stringify(sailing.route), sailing.capacity, sailing.evidence
    ]);
    await connection.execute("INSERT INTO liveaboard_sailing_terms VALUES (?,?,?,?,?,?,?,'open',NULL,?,?,?)", [
      sailing.id, sailing.supplier, sailing.boarding, sailing.departurePort, sailing.arrivalPort, sailing.minimum,
      sailing.holdMinutes, sailing.cancellation, JSON.stringify(sailing.terms), operator
    ]);
    for (const rate of sailing.terms.rates) {
      const cabins = sailing.cabins.filter(cabin => cabin.category === rate.category);
      await connection.execute("INSERT INTO liveaboard_departure_cabins VALUES (?,?,?,?)",
        [sailing.id, rate.category, cabins.length, cabins[0].berths]);
    }
    for (const cabin of sailing.cabins) {
      await connection.execute("INSERT INTO liveaboard_cabins VALUES (?,?,?,?,?)",
        [sailing.id, cabin.id, cabin.category, cabin.deck, cabin.sharing]);
    }
    await connection.commit();
    return "saved";
  } catch (error) {
    if (isDuplicate(error)) return "conflict";
    throw error;
  } finally { try { await connection.rollback(); } finally { connection.release(); } }
}

const sailingQuery = `SELECT d.departure_id,d.vessel_id,d.guest_capacity,v.vessel_name,
  DATE_FORMAT(d.starts_on,'%Y-%m-%d') AS starts_on,DATE_FORMAT(d.returns_on,'%Y-%m-%d') AS returns_on,d.route,
  t.supplier_id,t.minimum_guests,t.hold_minutes,t.departure_port,t.arrival_port,t.boarding_time,t.status,t.cancellation_terms,t.rate_terms,COALESCE(s.paused,0) AS sales_paused
  FROM liveaboard_departures d JOIN liveaboard_sailing_terms t USING (departure_id)
  JOIN liveaboard_vessels v USING (vessel_id) LEFT JOIN liveaboard_sales_state s USING (departure_id)`;

export const activeInventory = (db: Pool | PoolConnection, id: string, now: Date) => db.execute<ActiveRow[]>(
  `SELECT h.hold_id,h.guest_count,a.cabin_id,a.guests,a.berths,a.sharing_group
   FROM liveaboard_inventory_holds h LEFT JOIN liveaboard_hold_allocations a USING (departure_id,hold_id)
   LEFT JOIN liveaboard_reservation_links r USING (departure_id,hold_id)
   WHERE h.departure_id = ? AND h.released_at IS NULL AND (r.confirmed_at IS NOT NULL OR h.expires_at > ?)
   UNION ALL
   SELECT ch.claim_id,ch.guest_count,c.cabin_id,NULL,b.berths_per_cabin,'exclusive'
   FROM liveaboard_charter_claims ch JOIN liveaboard_charter_cabins c USING (claim_id,departure_id)
   JOIN liveaboard_cabins cb USING (departure_id,cabin_id)
   JOIN liveaboard_departure_cabins b USING (departure_id,category_id)
   WHERE ch.departure_id = ? AND ch.released_at IS NULL AND (ch.confirmed_at IS NOT NULL OR ch.expires_at > ?)`, [id, now, id, now]
);

export const cabinsForSailing = (db: Pool | PoolConnection, id: string) => db.execute<CabinRow[]>(
  `SELECT c.cabin_id,c.category_id,c.deck,c.sharing,b.berths_per_cabin FROM liveaboard_cabins c
   JOIN liveaboard_departure_cabins b USING(departure_id,category_id) WHERE c.departure_id = ? ORDER BY c.cabin_id`, [id]
);

function inventory(cabins: CabinRow[], active: ActiveRow[]) {
  return cabins.map(cabin => {
    const bookings = active.filter(row => row.cabin_id === cabin.cabin_id);
    return { ...cabin, bookings, free: cabin.berths_per_cabin - bookings.reduce((sum, row) => sum + Number(row.berths ?? 0), 0) };
  });
}
export const reservedGuests = (active: ActiveRow[]) => [...new Map(active.map(row => [row.hold_id, row.guest_count])).values()]
  .reduce((sum, guests) => sum + guests, 0);

export async function liveaboardDashboard(pool: Pool, id: string) {
  const [vessels] = await pool.execute<RowDataPacket[]>(
    `SELECT v.vessel_id,v.vessel_name,p.specifications FROM liveaboard_vessels v LEFT JOIN liveaboard_vessel_profiles p USING(vessel_id)
      ORDER BY v.vessel_name LIMIT 100`);
  const [departures] = await pool.execute<SailingRow[]>(sailingQuery + " ORDER BY d.starts_on DESC LIMIT 100");
  const departure = departures.find(row => row.departure_id === id) ?? (id
    ? (await pool.execute<SailingRow[]>(sailingQuery + " WHERE d.departure_id = ?", [id]))[0][0] : undefined);
  if (!departure) return { vessels, departures, departure, cabins: [], reservations: [], inquiries: [] };
  const [[cabins], [active], [reservations], [inquiries]] = await Promise.all([
    cabinsForSailing(pool, id), activeInventory(pool, id, new Date()),
    pool.execute<RowDataPacket[]>(`SELECT h.hold_id,h.guest_count,h.reservation_type,h.expires_at,h.released_at,l.confirmed_at,
      b.reference,COALESCE((SELECT p.passengers FROM liveaboard_passenger_revisions p WHERE p.request_key=l.request_key
        ORDER BY p.revision_id DESC LIMIT 1),JSON_QUERY(b.payload,'$.liveaboard.passengers')) AS passengers
      FROM liveaboard_reservation_links l
      JOIN liveaboard_inventory_holds h USING(departure_id,hold_id) JOIN booking_requests b USING(request_key)
      WHERE l.departure_id=? ORDER BY h.created_at DESC LIMIT 100`, [id]),
    pool.execute<RowDataPacket[]>("SELECT * FROM liveaboard_charter_inquiries WHERE departure_id=? ORDER BY recorded_at DESC LIMIT 100", [id])
  ]);
  return { vessels, departures, departure, cabins: inventory(cabins, active), reservations, inquiries,
    available: active.some(row => row.cabin_id === null) ? 0 : Math.max(0, departure.guest_capacity - reservedGuests(active)) };
}

function allocate(cabins: ReturnType<typeof inventory>, count: number, shared: boolean, group: ShareGroup) {
  const allocations: Allocation[] = [];
  let remaining = count;
  // Fill already occupied compatible cabins first. Use larger vacant cabins first for private groups.
  const ordered = [...cabins].sort((a, b) => shared ? b.bookings.length - a.bookings.length : b.free - a.free);
  for (const cabin of ordered) {
    if (!remaining) break;
    if (cabin.free < 1) continue;
    if (shared) {
      if (cabin.sharing === "private" || (cabin.sharing === "compatible" && group === "any")) continue;
      if (cabin.bookings.some(entry => entry.sharing_group !== group)) continue;
    } else if (cabin.bookings.length) continue;
    const guests = Math.min(remaining, cabin.free);
    allocations.push({ cabin: cabin.cabin_id, guests, berths: shared ? guests : cabin.berths_per_cabin, group: shared ? group : "exclusive" });
    remaining -= guests;
  }
  return remaining ? null : allocations;
}

function readGuest(form: URLSearchParams) {
  const guest = normalizeRequiredBookingContact({
    firstName: form.get("first_name") ?? "", lastName: form.get("last_name") ?? "",
    email: form.get("email") ?? "", phone: form.get("phone") ?? ""
  });
  return guest?.email.toLowerCase().endsWith(".test") ? guest : null;
}

const passengerNames = (value: string) => value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);

function checkoutOptions(form: URLSearchParams) {
  const departure = form.get("departure") ?? "";
  const category = form.get("category") ?? "";
  const idempotency = form.get("key") ?? "";
  const preferredCabin = form.get("cabin")?.trim() ?? "";
  const language = form.get("language");
  const type = form.get("type");
  const occupancy = form.get("occupancy");
  const group = form.get("sharing_group");
  const guests = passengerNames(form.get("passengers") ?? "");
  const extraIds = (form.get("extras") ?? "").split(",").map(value => value.trim()).filter(Boolean).sort();
  const offer = form.get("offer")?.trim() ?? "";
  const guest = readGuest(form);
  if (!safeId(departure) || !safeId(category) || (preferredCabin && !safeId(preferredCabin)) || !/^[a-f0-9-]{36}$/.test(idempotency) ||
    (language !== "en" && language !== "de") || (type !== "individual" && type !== "group") ||
    (occupancy !== "shared" && occupancy !== "private") || (group !== "any" && group !== "women" && group !== "men") ||
    !guest || !integer(guests.length, type === "group" ? 2 : 1, type === "group" ? 150 : 1) ||
    !guests.every(name => textField(name, 160)) || extraIds.some(id => !safeId(id)) || new Set(extraIds).size !== extraIds.length ||
    (offer && !safeId(offer))) return null;
  return { departure, category, preferredCabin, idempotency, language, type, occupancy, group, guests, extraIds, offer, guest } as const;
}

function quote(sailing: SailingRow, input: NonNullable<ReturnType<typeof checkoutOptions>>, allocations: Allocation[], now: Date) {
  const terms = dbJson<RateTerms>(sailing.rate_terms);
  const rate = terms.rates.find(item => item.category === input.category);
  const extras = input.extraIds.map(id => terms.extras.find(extra => extra.id === id));
  const offer = input.offer ? terms.offers.find(item => item.code === input.offer && new Date(item.bookBy) >= now) : null;
  if (!rate || extras.some(extra => !extra) || (input.offer && !offer)) return null;
  const fare = rate.perGuest * input.guests.length;
  const supplement = allocations.filter(row => row.group === "exclusive" && row.guests === 1 && row.berths > 1).length * rate.singleSupplement;
  const discount = offer ? Math.round(fare * offer.basisPoints / 10000) : 0;
  const items = [...terms.fees, ...extras.filter(item => item !== undefined)].map(item =>
    ({ label: item.label, minor: item.minor * (item.perGuest ? input.guests.length : 1) }));
  const total = fare + supplement - discount + items.reduce((sum, item) => sum + item.minor, 0);
  return { fare, supplement, discount, items, total };
}

const isDuplicate = (error: unknown) =>
  Boolean(error && typeof error === "object" && "code" in error && error.code === "ER_DUP_ENTRY");

export async function reserveLiveaboard(pool: Pool, form: URLSearchParams, now = new Date()) {
  const input = checkoutOptions(form);
  if (!liveaboardEnabled() || !input) return { status: "invalid" } as const;
  const requestKey = "liveaboard-" + input.idempotency;
  const hash = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  const committing = form.get("action") === "hold";
  const connection = await pool.getConnection();
  try {
    await connection.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
    await connection.beginTransaction();
    const [[departure]] = await connection.execute<RowDataPacket[]>(
      "SELECT departure_id FROM liveaboard_departures WHERE departure_id = ? FOR UPDATE", [input.departure]);
    if (!departure) return { status: "invalid" } as const;
    const [[existing]] = await connection.execute<RowDataPacket[]>(
      "SELECT reference,intent_hash FROM booking_requests WHERE request_key = ?", [requestKey]);
    if (existing) return existing.intent_hash === hash
      ? { status: "held", reference: String(existing.reference) } as const : { status: "conflict" } as const;
    const [[sailing]] = await connection.execute<SailingRow[]>(sailingQuery + " WHERE d.departure_id = ?", [input.departure]);
    if (!sailing) return { status: "invalid" } as const;
    if (sailing.sales_paused) return { status: "unavailable" } as const;
    const boarding = localDepartureToUtc(sailing.starts_on, sailing.boarding_time);
    if (!boarding || boarding <= now) return { status: "invalid" } as const;
    const [active] = await activeInventory(connection, input.departure, now);
    if (active.some(row => row.cabin_id === null) || reservedGuests(active) + input.guests.length > sailing.guest_capacity) {
      return { status: "unavailable" } as const;
    }
    const [cabins] = await cabinsForSailing(connection, input.departure);
    const categoryCabins = cabins.filter(cabin => cabin.category_id === input.category &&
      (!input.preferredCabin || cabin.cabin_id === input.preferredCabin));
    const allocations = allocate(inventory(categoryCabins, active),
      input.guests.length, input.occupancy === "shared", input.group);
    if (!allocations) return { status: "unavailable" } as const;
    const price = quote(sailing, input, allocations, now);
    if (!price) return { status: "invalid" } as const;
    const fingerprint = createHash("sha256").update(JSON.stringify([hash, sailing.starts_on, sailing.returns_on,
      sailing.boarding_time, sailing.departure_port, sailing.arrival_port, dbJson(sailing.route), allocations, price])).digest("hex");
    if (!committing) return { status: "quote", price, fingerprint } as const;
    if (form.get("reviewed_total") !== String(price.total) || form.get("reviewed_fingerprint") !== fingerprint) {
      return { status: "quote-changed" } as const;
    }
    if (form.get("accepted") !== "yes") return { status: "invalid" } as const;
    const holdId = randomUUID();
    const reference = randomUUID();
    const expires = new Date(Math.min(boarding.getTime(), now.getTime() + sailing.hold_minutes * 60_000));
    const payload: PendingBookingRequest = {
      product: "experience",
      receivedAt: now.toISOString(), notification: { recipient: "private-rehearsal@example.test", type: "booking-request-received" },
      legalAcceptance: [],
      liveaboard: {
        departureId: input.departure, holdId, vessel: sailing.vessel_name, supplier: sailing.supplier_id,
        endsOn: sailing.returns_on, departurePort: sailing.departure_port, arrivalPort: sailing.arrival_port,
        itinerary: dbJson(sailing.route), cancellation: sailing.cancellation_terms, cabinCategory: input.category,
        allocations, passengers: input.guests, charges: price.items, expiresAt: expires.toISOString()
      },
      draft: {
        customer: input.guest, language: input.language, accommodation: { hotelName: "" },
        paymentPreference: "cash", termsAccepted: false, privacyAcknowledged: false,
        experience: { tourId: productId, mode: input.occupancy, date: sailing.starts_on, departure: sailing.boarding_time,
          participants: { adults: input.guests.length, children: 0, infants: 0 }, pickupZoneId: null, currency: "EUR", extras: [] }
      },
      quotation: {
        valid: true, status: "priced", reason: "liveaboard-hold", tourId: productId,
        mode: input.occupancy, date: sailing.starts_on, departure: sailing.boarding_time, baseCurrency: "EUR", requestedCurrency: "EUR",
        breakdown: { tourSubtotal: (price.fare + price.supplement) / 100, pickupSubtotal: 0,
          extrasSubtotal: price.items.reduce((sum, item) => sum + item.minor, 0) / 100, discount: price.discount / 100,
          taxAdded: 0, total: price.total / 100 },
        convertedTotal: price.total / 100, exchangeRate: 1, availability: null, pricing: null, pickup: null,
        extras: null, ageExtras: null, discount: null, taxesIncluded: false, checkoutEnabled: false,
        inventoryConfirmed: false, priceGuaranteed: false, exchangeRateLocked: false,
        manualApprovalRequired: true, canReserve: false, canPay: false
      }
    };
    await connection.execute("INSERT INTO booking_requests (request_key,reference,intent_hash,received_at,payload) VALUES (?,?,?,?,?)",
      [requestKey, reference, hash, now, JSON.stringify(payload)]);
    await connection.execute("INSERT INTO liveaboard_inventory_holds VALUES (?,?,?,?,?,?,NULL)",
      [input.departure, holdId, input.type, input.guests.length, now, expires]);
    await connection.execute("INSERT INTO liveaboard_hold_cabins VALUES (?,?,?,?,?)", [input.departure, holdId, input.category,
      allocations.length, allocations.reduce((sum, row) => sum + row.berths, 0)]);
    for (const row of allocations) {
      await connection.execute("INSERT INTO liveaboard_hold_allocations VALUES (?,?,?,?,?,?)",
        [input.departure, holdId, row.cabin, row.guests, row.berths, row.group]);
    }
    await connection.execute("INSERT INTO liveaboard_reservation_links VALUES (?,?,?,NULL)", [input.departure, holdId, requestKey]);
    await connection.commit();
    return { status: "held", reference } as const;
  } catch (error) {
    if (isDuplicate(error)) return { status: "conflict" } as const;
    throw error;
  } finally { try { await connection.rollback(); } finally { connection.release(); } }
}

export async function decideLiveaboardHold(connection: PoolConnection, requestKey: Buffer, snapshot: LiveaboardSnapshot,
  decision: "approved" | "declined", now: Date) {
  if (!liveaboardEnabled()) return false;
  await connection.execute("SELECT departure_id FROM liveaboard_departures WHERE departure_id=? FOR UPDATE", [snapshot.departureId]);
  const [[sailing]] = await connection.execute<RowDataPacket[]>(
    "SELECT status FROM liveaboard_sailing_terms WHERE departure_id=? FOR UPDATE", [snapshot.departureId]);
  const [[hold]] = await connection.execute<RowDataPacket[]>(`SELECT h.expires_at,h.released_at FROM liveaboard_inventory_holds h
    JOIN liveaboard_reservation_links l USING(departure_id,hold_id) WHERE l.request_key=? AND l.departure_id=? AND l.hold_id=? FOR UPDATE`,
    [requestKey, snapshot.departureId, snapshot.holdId]);
  if (!hold || !sailing) return false;
  if (decision === "declined") {
    await connection.execute("UPDATE liveaboard_inventory_holds SET released_at=COALESCE(released_at,?) WHERE departure_id=? AND hold_id=?",
      [now, snapshot.departureId, snapshot.holdId]);
    return true;
  }
  if (sailing.status !== "confirmed" || hold.released_at || hold.expires_at.getTime() <= Math.max(now.getTime(), Date.now())) return false;
  await connection.execute("UPDATE liveaboard_reservation_links SET confirmed_at=? WHERE request_key=?", [now, requestKey]);
  return true;
}

export async function updateSailingStatus(pool: Pool, form: URLSearchParams, operator: string) {
  const departure = form.get("departure") ?? "";
  const evidence = form.get("evidence")?.trim() ?? "";
  const participants = Number(form.get("participants"));
  const action = form.get("action");
  if (!liveaboardEnabled() || !safeId(departure) || !textField(evidence, 300) ||
    (action !== "confirm-sailing" && action !== "pause" && action !== "resume")) return "invalid";
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[inventoryRow]] = await connection.execute<RowDataPacket[]>(
      "SELECT guest_capacity FROM liveaboard_departures WHERE departure_id=? FOR UPDATE", [departure]);
    const [[terms]] = await connection.execute<RowDataPacket[]>(
      "SELECT status,minimum_guests FROM liveaboard_sailing_terms WHERE departure_id=? FOR UPDATE", [departure]);
    if (!inventoryRow || !terms) return "invalid";
    if (action === "confirm-sailing") {
      if (terms.status !== "open" || !integer(participants, terms.minimum_guests, inventoryRow.guest_capacity)) return "invalid";
      await connection.execute("UPDATE liveaboard_sailing_terms SET status='confirmed',confirmation_evidence=? WHERE departure_id=?",
        [evidence, departure]);
    } else {
      await connection.execute("INSERT INTO liveaboard_sales_state VALUES (?,?) ON DUPLICATE KEY UPDATE paused=VALUES(paused)",
        [departure, action === "pause"]);
    }
    await connection.execute(`INSERT INTO liveaboard_operations_audit
      (departure_id,action,evidence,recorded_by,recorded_at) VALUES (?,?,?,?,UTC_TIMESTAMP(3))`,
      [departure, action === "confirm-sailing" ? "confirm" : action, evidence, operator]);
    await connection.commit();
    return "saved";
  } finally { try { await connection.rollback(); } finally { connection.release(); } }
}

export async function recordCharterInquiry(pool: Pool, form: URLSearchParams, operator: string) {
  const departure = form.get("departure") ?? "";
  const type = form.get("type");
  const guest = readGuest(form);
  const count = Number(form.get("count"));
  if (!liveaboardEnabled() || !safeId(departure) || !guest || !integer(count, 1, 300) ||
    (type !== "half-charter" && type !== "full-charter")) return "invalid";
  const [result] = await pool.execute<ResultSetHeader>(`INSERT INTO liveaboard_charter_inquiries
    (inquiry_id,departure_id,charter_type,guest_count,contact_name,contact_email,recorded_by,recorded_at)
    SELECT ?,d.departure_id,?,?,?,?,?,UTC_TIMESTAMP(3) FROM liveaboard_departures d JOIN liveaboard_sailing_terms USING(departure_id)
    WHERE d.departure_id=? AND d.guest_capacity >= ?`, [randomUUID(), type, count, guest.firstName + " " + guest.lastName, guest.email, operator, departure, count]);
  return result.affectedRows === 1 ? "saved" : "invalid";
}

export async function reviewCharterInquiry(pool: Pool, form: URLSearchParams, operator: string) {
  const id = form.get("inquiry") ?? "";
  const resolution = form.get("resolution");
  if (!liveaboardEnabled() || !/^[a-f0-9-]{36}$/.test(id) || (resolution !== "reviewed" && resolution !== "declined")) return "invalid";
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[inquiry]] = await connection.execute<RowDataPacket[]>(
      "SELECT departure_id FROM liveaboard_charter_inquiries WHERE inquiry_id=?", [id]);
    if (!inquiry) return "invalid";
    await connection.execute("SELECT departure_id FROM liveaboard_departures WHERE departure_id=? FOR UPDATE", [inquiry.departure_id]);
    if (resolution === "declined") {
      const [[claim]] = await connection.execute<RowDataPacket[]>(
        `SELECT claim_id FROM liveaboard_charter_claims WHERE inquiry_id=? AND released_at IS NULL
          AND (confirmed_at IS NOT NULL OR expires_at>UTC_TIMESTAMP(3)) FOR UPDATE`, [id]);
      if (claim) return "conflict";
    }
    const [result] = await connection.execute<ResultSetHeader>(
      "UPDATE liveaboard_charter_inquiries SET resolution=?,reviewed_by=?,reviewed_at=UTC_TIMESTAMP(3) WHERE inquiry_id=? AND resolution IS NULL",
      [resolution, operator, id]);
    await connection.commit();
    return result.affectedRows === 1 ? "saved" : "conflict";
  } finally { try { await connection.rollback(); } finally { connection.release(); } }
}


export async function revisePassengerManifest(pool: Pool, form: URLSearchParams, operator: string) {
  const reference = form.get("reference") ?? "";
  const departure = form.get("departure") ?? "";
  const reason = form.get("evidence")?.trim() ?? "";
  const passengers = passengerNames(form.get("passengers") ?? "");
  if (!liveaboardEnabled() || !/^[a-f0-9-]{36}$/.test(reference) || !safeId(departure) ||
    !textField(reason, 300) || !passengers.length || passengers.length > 150 || !passengers.every(name => textField(name, 160))) return "invalid";
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[booking]] = await connection.execute<RowDataPacket[]>(
      "SELECT request_key FROM booking_requests WHERE reference=? FOR UPDATE", [reference]);
    if (!booking) return "invalid";
    const [[hold]] = await connection.execute<RowDataPacket[]>(`SELECT h.guest_count FROM liveaboard_reservation_links l
      JOIN liveaboard_inventory_holds h USING(departure_id,hold_id) WHERE l.request_key=? AND l.departure_id=?
      AND h.released_at IS NULL AND (l.confirmed_at IS NOT NULL OR h.expires_at > UTC_TIMESTAMP(3))`, [booking.request_key, departure]);
    if (!hold || hold.guest_count !== passengers.length) return "invalid";
    await connection.execute(`INSERT INTO liveaboard_passenger_revisions (request_key,passengers,evidence,recorded_by,recorded_at)
      VALUES (?,?,?,?,UTC_TIMESTAMP(3))`, [booking.request_key, JSON.stringify(passengers), reason, operator]);
    await connection.commit();
    return "saved";
  } finally { try { await connection.rollback(); } finally { connection.release(); } }
}
