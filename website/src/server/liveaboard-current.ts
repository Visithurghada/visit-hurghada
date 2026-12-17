import type { Pool, RowDataPacket } from "mysql2/promise";
import type { PendingBookingRequest } from "./booking-request-intake.ts";
import { dbJson } from "./liveaboard-configuration.ts";

export type LiveaboardCurrent = {
  status: "confirmed" | "amended" | "cancelled";
  booking: Extract<PendingBookingRequest, { product: "experience" }>;
  cabins: string[];
};

export async function getLiveaboardCurrent(pool: Pool, reference: string, original: PendingBookingRequest): Promise<LiveaboardCurrent | null> {
  if (original.product !== "experience" || !original.liveaboard) return null;
  const [[row]] = await pool.execute<RowDataPacket[]>(
    `SELECT DATE_FORMAT(d.starts_on,'%Y-%m-%d') AS starts_on,DATE_FORMAT(d.returns_on,'%Y-%m-%d') AS returns_on,
     d.route,t.boarding_time,t.departure_port,t.arrival_port,z.amendment_id AS cancellation,
     (SELECT JSON_ARRAYAGG(a.cabin_id ORDER BY a.cabin_id) FROM liveaboard_hold_allocations a
      WHERE a.departure_id=l.departure_id AND a.hold_id=l.hold_id) AS cabins
     FROM booking_requests r JOIN liveaboard_reservation_links l USING(request_key)
     JOIN liveaboard_departures d USING(departure_id) JOIN liveaboard_sailing_terms t USING(departure_id)
     LEFT JOIN liveaboard_booking_cancellations z USING(request_key)
     WHERE r.reference=? AND l.confirmed_at IS NOT NULL`, [reference]);
  if (!row) return null;
  const trip = original.liveaboard;
  const cabins = dbJson<string[]>(row.cabins ?? []);
  const itinerary = dbJson<string[]>(row.route);
  const old = original.draft.experience;
  const changed = old.date !== row.starts_on || old.departure !== row.boarding_time || trip.endsOn !== row.returns_on ||
    trip.departurePort !== row.departure_port || trip.arrivalPort !== row.arrival_port ||
    JSON.stringify(trip.itinerary) !== JSON.stringify(itinerary) ||
    JSON.stringify(trip.allocations.map(item => item.cabin).sort()) !== JSON.stringify(cabins);
  return {
    status: row.cancellation ? "cancelled" : changed ? "amended" : "confirmed",
    cabins,
    booking: {
      ...original,
      draft: { ...original.draft, experience: { ...old, date: row.starts_on, departure: row.boarding_time } },
      quotation: { ...original.quotation, date: row.starts_on, departure: row.boarding_time },
      liveaboard: { ...trip, endsOn: row.returns_on, departurePort: row.departure_port, arrivalPort: row.arrival_port, itinerary }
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
