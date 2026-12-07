import { createHash } from "node:crypto";
import { checkoutDependencies } from "../lib/checkout-dependencies.ts";
import { getMinimumAdults } from "../lib/booking-participants.ts";
import tariffs from "../data/transfer-tariffs.json" with { type: "json" };
import agePricing from "../data/age-pricing-config.json" with { type: "json" };
import { transferRoutes, transferVehicles, type TransferTariffs } from "../lib/private-transfers.ts";
import type { Rates } from "../lib/booking-pricing.ts";

export interface CatalogRate {
  id: string;
  label: string;
  product: string;
  currency: "EUR";
  minorUnits: number;
  basis: string;
  minimumGuests: number | null;
  minimumAdults?: number;
  source: string;
  departureTimes: string[];
  minimumMinorUnits?: number;
}

const rates = new Map<string, CatalogRate>();
const moneyFields = { adultPrice: "Adult", childPrice: "Child", infantPrice: "Infant" } as const;

function register(rate: Omit<CatalogRate, "currency" | "minorUnits">, amount: number | null) {
  if (amount === null) return;
  const minorUnits = Math.round(amount * 100);
  if (!Number.isSafeInteger(minorUnits) || minorUnits < 0 || Math.abs(amount * 100 - minorUnits) > .000001) {
    throw new Error(`Invalid catalog pricing for ${rate.id}`);
  }
  if (rates.has(rate.id)) throw new Error(`Duplicate catalog pricing identity: ${rate.id}`);
  rates.set(rate.id, { ...rate, currency: "EUR", minorUnits });
}

for (const [id, config] of Object.entries(checkoutDependencies.tours)) {
  if (config.currency !== "EUR") continue;
  const registerOption = (mode: "shared" | "private", values: Rates, suffix: string, basis: string) => {
    const availability = config.availability?.[mode] ?? config.availability;
    for (const [field, person] of Object.entries(moneyFields)) {
      register({
        id: `experience:${id}:${mode}${suffix}:${field}`,
        label: `${person} · ${mode}${suffix.replace(":", " · ")}`,
        product: id, basis,
        minimumGuests: config[mode].minimumGuests ?? null,
        minimumAdults: getMinimumAdults(config),
        source: "Experience booking catalog",
        departureTimes: availability?.departureTimes ?? []
      }, values[field as keyof Rates]);
    }
  };
  if (config.shared.enabled) registerOption("shared", config.shared, "", "Per person");
  if (config.private.enabled) {
    for (const tier of config.private.pricingTiers) {
      const basis = config.private.pricingBasis === "allGuests" ? "all guests"
        : config.private.pricingBasis === "payingGuests" ? "paying guests" : "adults";
      registerOption("private", tier, `:${tier.minAdults}-${tier.maxAdults}`, `Per person · tier based on ${basis}`);
    }
  }
}

for (const [id, config] of Object.entries(checkoutDependencies.extras)) {
  if (config.currency !== "EUR") continue;
  for (const extra of config.items) {
    if (!extra.confirmed) continue;
    register({
      id: `extra:${id}:${extra.id}`, label: extra.name, product: id,
      basis: extra.pricingModel, minimumGuests: null, source: "Experience extras catalog",
      departureTimes: []
    }, extra.unitPrice);
  }
}

for (const [id, config] of Object.entries(agePricing.experiences)) {
  for (const extra of config.items) {
    if (!extra.confirmed || extra.pricing.currency !== "EUR") continue;
    for (const band of extra.pricing.bands) {
      register({
        id: `age-extra:${id}:${extra.id}:${band.id}`, label: `${extra.name.en} · ages ${band.minimumAge}–${band.maximumAge}`,
        product: id, basis: "Per participant in age band", minimumGuests: extra.pricing.minimumParticipants,
        minimumAdults: extra.pricing.minimumAdults,
        source: "Confirmed age-band extra catalog", departureTimes: []
      }, band.unitPrice);
    }
  }
}

const transferCatalog: TransferTariffs = tariffs;
for (const route of transferRoutes) {
  for (const vehicle of Object.keys(transferVehicles) as (keyof typeof transferVehicles)[]) {
    const fare = transferCatalog.routes[route.id]?.[vehicle];
    if (transferCatalog.currency !== "EUR" || !fare?.approved || !fare.source.trim()
      || !Number.isSafeInteger(fare.cents) || fare.cents < 1) continue;
    const id = `transfer:${route.id}:${vehicle}`;
    rates.set(id, {
      id, label: `${route.from} → ${route.to} · ${vehicle}`, product: route.id, currency: "EUR", minorUnits: fare.cents,
      basis: "Per vehicle, one direction", minimumGuests: null, source: fare.source, departureTimes: [], minimumMinorUnits: 1
    });
  }
}

for (const [city, extras] of Object.entries(transferCatalog.extras)) {
  if (transferCatalog.currency !== "EUR") break;
  for (const [id, extra] of Object.entries(extras)) {
    if (!extra.approved || !extra.source.trim() || !Number.isSafeInteger(extra.cents) || extra.cents < 1) continue;
    const key = `transfer-extra:${city}:${id}`;
    rates.set(key, {
      id: key, label: `${city} · ${id}`, product: city, currency: "EUR", minorUnits: extra.cents,
      basis: `Per ${extra.basis}`, minimumGuests: null, source: extra.source, departureTimes: [], minimumMinorUnits: 1
    });
  }
}

for (const [city, extras] of Object.entries(transferCatalog.extras)) {
  if (transferCatalog.currency !== "EUR") break;
  for (const [id, extra] of Object.entries(extras)) {
    if (!extra.approved || !extra.source.trim() || !Number.isSafeInteger(extra.cents) || extra.cents < 1) continue;
    const key = `transfer-extra:${city}:${id}`;
    rates.set(key, {
      id: key, label: `${city} · ${id}`, product: city, currency: "EUR", minorUnits: extra.cents,
      basis: `Per ${extra.basis}`, minimumGuests: null, source: extra.source, departureTimes: [], minimumMinorUnits: 1
    });
  }
}

export const getCatalogRate = (id: string) => rates.get(id);
for (const [city, extras] of Object.entries(transferCatalog.extras)) {
  if (transferCatalog.currency !== "EUR") break;
  for (const [id, extra] of Object.entries(extras)) {
    if (!extra.approved || !extra.source.trim() || !Number.isSafeInteger(extra.cents) || extra.cents < 1) continue;
    const key = `transfer-extra:${city}:${id}`;
    rates.set(key, {
      id: key, label: `${city} · ${id}`, product: city, currency: "EUR", minorUnits: extra.cents,
      basis: `Per ${extra.basis}`, minimumGuests: null, source: extra.source, departureTimes: [], minimumMinorUnits: 1
    });
  }
}

for (const [city, extras] of Object.entries(transferCatalog.extras)) {
  if (transferCatalog.currency !== "EUR") break;
  for (const [id, extra] of Object.entries(extras)) {
    if (!extra.approved || !extra.source.trim() || !Number.isSafeInteger(extra.cents) || extra.cents < 1) continue;
    const key = `transfer-extra:${city}:${id}`;
    rates.set(key, {
      id: key, label: `${city} · ${id}`, product: city, currency: "EUR", minorUnits: extra.cents,
      basis: `Per ${extra.basis}`, minimumGuests: null, source: extra.source, departureTimes: [], minimumMinorUnits: 1
    });
  }
}

export const getCatalogRates = () => [...rates.values()];
export const rateFingerprint = (rate: CatalogRate) => createHash("sha256").update(JSON.stringify(rate)).digest("hex");

export interface RateProposal {
  currency: "EUR";
  minorUnits: number;
  effectiveFrom: string;
  effectiveThrough: string | null;
  departureTime: string | null;
}

function isDate(value: string) {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function parseRateProposal(form: URLSearchParams, rate: CatalogRate): RateProposal | null {
  const amount = form.get("minorUnits") ?? "";
  const from = form.get("effectiveFrom") ?? "";
  const through = form.get("effectiveThrough") || null;
  const departure = form.get("departureTime") || null;
  const minorUnits = Number(amount);
  if (form.get("currency") !== rate.currency || !/^\d{1,15}$/.test(amount)
    || !Number.isSafeInteger(minorUnits) || minorUnits < (rate.minimumMinorUnits ?? 0)
    || !isDate(from) || (through && (!isDate(through) || through < from))
    || (departure && !rate.departureTimes.includes(departure))) return null;

  return { currency: rate.currency, minorUnits, effectiveFrom: from, effectiveThrough: through, departureTime: departure };
}
