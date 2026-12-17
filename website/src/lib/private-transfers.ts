import { applies } from "./catalog-release-rates.ts";
import { rates as releasedRates } from "../data/catalog-release.ts";
import tariffData from "../data/transfer-tariffs.json" with { type: "json" };
import type { ReviewedBookingPrice } from "./booking-request.ts";

export function getReviewedTransferPrice(totalCents: number, currency: string, displayTotal: number): ReviewedBookingPrice {
  return { currency, baseTotalMinor: totalCents, displayTotalMinor: Math.round(displayTotal * 100) };
}

export const transferVehicles = {
  sedan: { passengers: 3, suitcases: 2 },
  minivan: { passengers: 8, suitcases: 8 }
} as const;

export const transferPlaces = [
  "airport", "hurghada", "el-gouna", "sahl-hasheesh", "makadi-bay",
  "soma-bay", "safaga", "marsa-alam", "luxor", "cairo"
] as const;

export type TransferPlace = typeof transferPlaces[number];
export type TransferVehicle = keyof typeof transferVehicles;
type Extra = "guide" | "tickets";
type CulturalCity = "luxor" | "cairo";

export const transferExtras = ["guide", "tickets"] as const;

const airportDestinations = transferPlaces.slice(1, 8);
const cityDestinations = transferPlaces.slice(2);
const connections = [
  ...airportDestinations.map(to => ["airport", to] as const),
  ...cityDestinations.map(to => ["hurghada", to] as const)
];

export const transferRoutes = connections.flatMap(([from, to]) => [
  { id: `${from}:${to}`, from, to },
  { id: `${to}:${from}`, from: to, to: from }
]);

interface TransferLeg {
  dateTime: string;
  pickup: string;
  dropoff: string;
  flightNumber?: string;
}

export interface TransferSelection {
  from: TransferPlace;
  to: TransferPlace;
  trip: "one-way" | "round-trip";
  vehicle: TransferVehicle;
  passengers: number;
  suitcases: number;
  outbound: TransferLeg;
  returning?: TransferLeg;
  extras?: Extra[];
}

interface ApprovedAmount {
  cents: number;
  approved: boolean;
  source: string;
}

export interface TransferTariffs {
  currency: string;
  routes: Record<string, Partial<Record<TransferVehicle, ApprovedAmount>>>;
  extras: Partial<Record<CulturalCity, Partial<Record<Extra, ApprovedAmount & { basis: "booking" | "passenger" }>>>>;
}

const egyptTime = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Africa/Cairo",
  dateStyle: "short",
  timeStyle: "short"
});

function resolveEgyptPickupTime(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
    return null;
  }
  const timestamp = new Date(`${value}:00Z`);
  if (!Number.isFinite(timestamp.getTime()) || timestamp.toISOString().slice(0, 16) !== value) {
    return null;
  }

  // Check Egypt's standard and daylight offsets against the Cairo time zone.
  // A local time in a DST gap has no match. A repeated hour has two.
  const matches = [2, 3].map(offset => timestamp.getTime() - offset * 3_600_000)
    .filter(instant => egyptTime.format(instant).replace(" ", "T") === value);
  return matches.length === 1 ? matches[0] : null;
}

function hasText(value: unknown, limit: number) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= limit;
}

function validLegDetails(leg: TransferLeg | undefined, airport: boolean): leg is TransferLeg {
  return !!leg && hasText(leg.pickup, 200) && hasText(leg.dropoff, 200)
    && (airport ? hasText(leg.flightNumber, 30) : !leg.flightNumber);
}

function approvedCents(amount: ApprovedAmount | undefined) {
  return amount?.approved === true && hasText(amount.source, 500)
    && Number.isSafeInteger(amount.cents) && amount.cents > 0
    ? amount.cents : null;
}

export function getTransferExtrasCity(from: string, to: string) {
  return [from, to].find((place): place is CulturalCity => place === "luxor" || place === "cairo");
}

export function quotePrivateTransfer(
  selection: TransferSelection,
  tariffs: TransferTariffs | undefined = undefined,
  now = new Date()
) {
  const rates = tariffs ? [] : releasedRates;
  tariffs ??= tariffData;
  const scopedCents = (key: string, localDateTime: string, source: ApprovedAmount | undefined) => {
    const cents = approvedCents(source);
    if (cents === null) return null;
    return rates.find(rate => rate.id === key && applies(rate, localDateTime.slice(0, 10)))?.minorUnits ?? cents;
  };
  const { from, to, trip, vehicle, passengers, suitcases, outbound, returning, extras = [] } = selection;
  const route = transferRoutes.find(candidate => candidate.from === from && candidate.to === to);
  if (!route || (trip !== "one-way" && trip !== "round-trip")) {
    return { status: "invalid", reason: "route" } as const;
  }
  const limits = Object.hasOwn(transferVehicles, vehicle) ? transferVehicles[vehicle] : undefined;
  if (!limits || !Number.isInteger(passengers) || passengers < 1 || passengers > limits.passengers
    || !Number.isInteger(suitcases) || suitcases < 0 || suitcases > limits.suitcases) {
    return { status: "invalid", reason: "capacity" } as const;
  }

  const airport = from === "airport" || to === "airport";
  if (!Number.isFinite(now.getTime()) || !validLegDetails(outbound, airport)
    || (trip === "round-trip" ? !validLegDetails(returning, airport) : returning !== undefined)) {
    return { status: "invalid", reason: "itinerary" } as const;
  }

  const outboundTime = resolveEgyptPickupTime(outbound.dateTime);
  const returnTime = returning === undefined ? undefined : resolveEgyptPickupTime(returning.dateTime);
  if (outboundTime === null || returnTime === null) {
    return { status: "invalid", reason: "localTime" } as const;
  }
  if (outboundTime <= now.getTime() || (returnTime !== undefined && returnTime <= outboundTime)) {
    return { status: "invalid", reason: "itinerary" } as const;
  }

  const city = getTransferExtrasCity(from, to);
  if (!Array.isArray(extras) || new Set(extras).size !== extras.length
    || extras.some(extra => !city || !transferExtras.includes(extra))) {
    return { status: "invalid", reason: "extras" } as const;
  }

  // Amounts are explicitly approved EUR cents per vehicle leg or with an explicit charging basis for add-ons.
  const outboundCents = scopedCents(`transfer:${route.id}:${vehicle}`, outbound.dateTime, tariffs.routes[route.id]?.[vehicle]);
  const returnCents = trip === "round-trip"
    ? scopedCents(`transfer:${to}:${from}:${vehicle}`, returning!.dateTime, tariffs.routes[`${to}:${from}`]?.[vehicle]) : 0;
  if (tariffs.currency !== "EUR" || outboundCents === null || returnCents === null) {
    return { status: "unpriced", reason: "tariff" } as const;
  }
  let extrasCents = 0;
  for (const extra of extras) {
    const amount = city ? tariffs.extras[city]?.[extra] : undefined;
    const cents = scopedCents(`transfer-extra:${city}:${extra}`, outbound.dateTime, amount);
    if (cents === null || (amount?.basis !== "booking" && amount?.basis !== "passenger")) {
      return { status: "unpriced", reason: "addon" } as const;
    }
    extrasCents += cents * (amount.basis === "passenger" ? passengers : 1);
  }
  const totalCents = outboundCents + returnCents + extrasCents;
  if (!Number.isSafeInteger(totalCents)) {
    return { status: "unpriced", reason: "tariff" } as const;
  }

  return {
    status: "priced",
    currency: "EUR",
    outboundCents,
    returnCents,
    extrasCents,
    totalCents,
    inventoryConfirmed: false,
    manualApprovalRequired: true,
    canReserve: false,
    canPay: false
  } as const;
}
