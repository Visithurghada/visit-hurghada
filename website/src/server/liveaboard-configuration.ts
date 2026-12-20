import { localDepartureToUtc } from "../lib/booking-availability.ts";

export const liveaboardEnabled = () => {
  const { BOOKING_DB_HOST: host, BOOKING_DB_NAME: name, VH_PRIVATE_STAGING: staging } = process.env;
  return process.env.BOOKING_PRIVATE_LIVEABOARD_ENABLED === "1" &&
    ((name === "booking_ci" && host === "127.0.0.1") ||
    (staging === "1" && name === "booking_preview" && (host === "database" || host === "127.0.0.1")));
};

export type Sharing = "private" | "open" | "compatible";
type Charge = { id: string; label: string; minor: number; perGuest: boolean };
type Rate = { category: string; perGuest: number; singleSupplement: number };
type Offer = { code: string; basisPoints: number; bookBy: string };
export type RateTerms = { rates: Rate[]; fees: Charge[]; extras: Charge[]; offers: Offer[] };

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const identifier = (value: unknown): value is string => typeof value === "string" && /^[a-z0-9][a-z0-9-]{0,62}$/.test(value);
export const textField = (value: unknown, max: number): value is string =>
  typeof value === "string" && value.trim().length > 0 && value.length <= max && !/[\p{Cc}]/u.test(value);
export const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
export const readJson = (value: string) => {
  try { return JSON.parse(value) as unknown; } catch { return null; }
};
export const dbJson = <T>(value: T | string): T => typeof value === "string" ? JSON.parse(value) as T : value;

function charges(value: unknown): value is Charge[] {
  return Array.isArray(value) && value.length <= 30 && value.every(item => record(item) && identifier(item.id) &&
    textField(item.label, 150) && integer(item.minor, 0, 100000000) && typeof item.perGuest === "boolean") &&
    new Set(value.map(item => item.id)).size === value.length;
}

function readRates(value: unknown, categories: Set<string>, starts: Date): RateTerms | null {
  if (!record(value)) return null;
  const { rates, fees, extras, offers } = value;
  if (!Array.isArray(rates) || rates.length !== categories.size || !rates.every(item => record(item) &&
    typeof item.category === "string" && categories.has(item.category) && integer(item.perGuest, 1, 100000000) &&
    integer(item.singleSupplement, 0, 100000000)) || new Set(rates.map(item => item.category)).size !== categories.size ||
    !charges(fees) || !charges(extras) || !Array.isArray(offers) || offers.length > 30 ||
    !offers.every(item => record(item) && identifier(item.code) && integer(item.basisPoints, 1, 9999) &&
      typeof item.bookBy === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/.test(item.bookBy) &&
      Number.isFinite(Date.parse(item.bookBy)) && new Date(item.bookBy) <= starts &&
      new Date(item.bookBy).toISOString().slice(0, 16) + "Z" === item.bookBy) ||
    new Set(offers.map(item => item.code)).size !== offers.length) return null;
  return { rates, fees, extras, offers };
}

type Cabin = { id: string; category: string; deck: string; berths: number; sharing: Sharing };
export type SailingInput = {
  id: string; vessel: string; supplier: string; startsOn: string; returnsOn: string; boarding: string; departurePort: string;
  arrivalPort: string; route: string[]; capacity: number; minimum: number; holdMinutes: number;
  evidence: string; cancellation: string; cabins: Cabin[]; terms: RateTerms;
};
export function readSailing(value: unknown): SailingInput | null {
  if (!record(value)) return null;
  const { id, vessel, supplier, startsOn, returnsOn, boarding, departurePort, arrivalPort, route, capacity,
    minimum, holdMinutes, evidence, cancellation, cabins, terms } = value;
  if (!identifier(id) || !identifier(vessel) || typeof supplier !== "string" || !/^[a-f0-9-]{36}$/.test(supplier) ||
    typeof startsOn !== "string" || typeof returnsOn !== "string" || typeof boarding !== "string" ||
    startsOn >= returnsOn || !localDepartureToUtc(returnsOn, "12:00") || !textField(departurePort, 120) ||
    !textField(arrivalPort, 120) || !Array.isArray(route) || !route.length || route.length > 40 ||
    !route.every(stop => textField(stop, 250)) || !integer(capacity, 1, 300) || !integer(minimum, 1, capacity) ||
    !integer(holdMinutes, 1, 10080) || !textField(evidence, 300) || !textField(cancellation, 2000) ||
    !Array.isArray(cabins) || !cabins.length || cabins.length > 150 ||
    !cabins.every(cabin => record(cabin) && identifier(cabin.id) && identifier(cabin.category) &&
      textField(cabin.deck, 100) && integer(cabin.berths, 1, 12) && ["private", "open", "compatible"].includes(String(cabin.sharing))) ||
    new Set(cabins.map(cabin => cabin.id)).size !== cabins.length ||
    cabins.reduce((sum, cabin) => sum + cabin.berths, 0) < capacity) return null;
  const start = localDepartureToUtc(startsOn, boarding);
  const categories = new Map<string, number>();
  for (const cabin of cabins) {
    if (categories.has(cabin.category) && categories.get(cabin.category) !== cabin.berths) return null;
    categories.set(cabin.category, cabin.berths);
  }
  const rateTerms = start && readRates(terms, new Set(categories.keys()), start);
  if (!rateTerms) return null;
  return { id, vessel, supplier, startsOn, returnsOn, boarding, departurePort, arrivalPort, route, capacity,
    minimum, holdMinutes, evidence, cancellation, cabins, terms: rateTerms };
}
