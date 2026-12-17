import type { Pool, RowDataPacket } from "mysql2/promise";
import type { PendingBookingRequest } from "./booking-request-intake.ts";
import { dbJson } from "./liveaboard-configuration.ts";

export type LiveaboardCurrent = {
  status: "confirmed" | "amended" | "cancelled";
  booking: Extract<PendingBookingRequest, { product: "experience" }>;
  cabins: string[];
};

type CancellationSnapshot = {
  schedule: { starts: string; returns: string; boarding: string; from: string; to: string; itinerary: string[] };
  cabins: string[];
};

export async function getLiveaboardCurrent(pool: Pool, reference: string, original: PendingBookingRequest): Promise<LiveaboardCurrent | null> {
  if (original.product !== "experience" || !original.liveaboard) return null;
  const [[row]] = await pool.execute<RowDataPacket[]>(
    `SELECT DATE_FORMAT(d.starts_on,'%Y-%m-%d') AS starts_on,DATE_FORMAT(d.returns_on,'%Y-%m-%d') AS returns_on,
     d.route,t.boarding_time,t.departure_port,t.arrival_port,z.amendment_id AS cancellation, amendment.before_details AS cancelled_details,
     (SELECT JSON_ARRAYAGG(a.cabin_id ORDER BY a.cabin_id) FROM liveaboard_hold_allocations a
      WHERE a.departure_id=l.departure_id AND a.hold_id=l.hold_id) AS cabins
     FROM booking_requests r JOIN liveaboard_reservation_links l USING(request_key)
     JOIN liveaboard_departures d USING(departure_id) JOIN liveaboard_sailing_terms t USING(departure_id)
     LEFT JOIN liveaboard_booking_cancellations z USING(request_key)
     LEFT JOIN liveaboard_booking_amendments amendment ON amendment.amendment_id=z.amendment_id
     WHERE r.reference=? AND l.confirmed_at IS NOT NULL`, [reference]);
  if (!row) return null;
  const trip = original.liveaboard;
  const cancelled = row.cancelled_details ? dbJson<CancellationSnapshot>(row.cancelled_details) : null;
  const cabins = cancelled?.cabins ?? dbJson<string[]>(row.cabins ?? []);
  const schedule = cancelled?.schedule ?? { starts: row.starts_on, returns: row.returns_on, boarding: row.boarding_time,
    from: row.departure_port, to: row.arrival_port, itinerary: dbJson<string[]>(row.route) };
  const old = original.draft.experience;
  const changed = old.date !== row.starts_on || old.departure !== row.boarding_time || trip.endsOn !== row.returns_on ||
    trip.departurePort !== row.departure_port || trip.arrivalPort !== row.arrival_port ||
    JSON.stringify(trip.itinerary) !== JSON.stringify(schedule.itinerary) ||
    JSON.stringify(trip.allocations.map(item => item.cabin).sort()) !== JSON.stringify(cabins);
  return {
    status: row.cancellation ? "cancelled" : changed ? "amended" : "confirmed",
    cabins,
    booking: {
      ...original,
      draft: { ...original.draft, experience: { ...old, date: schedule.starts, departure: schedule.boarding } },
      quotation: { ...original.quotation, date: schedule.starts, departure: schedule.boarding },
      liveaboard: { ...trip, endsOn: schedule.returns, departurePort: schedule.from, arrivalPort: schedule.to, itinerary: schedule.itinerary }
    }
  };
}

export function liveaboardStatusLabel(status: LiveaboardCurrent["status"], language: "en" | "de") {
  if (status === "cancelled") return language === "de" ? "Storniert" : "Cancelled";
  if (status === "amended") return language === "de" ? "Änderung bestätigt" : "Amendment confirmed";
  return language === "de" ? "Bestätigt" : "Confirmed";
}

export function cancelledPaymentNote(language: "en" | "de") {
  return language === "de"
    ? "Die Buchung wurde storniert. Zahlungsbelege bleiben verfügbar. Unser Team klärt die Abrechnung separat."
    : "The reservation has been cancelled. Payment receipts remain available. Our team handles settlement separately.";
}
