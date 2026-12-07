import { createHash } from "node:crypto";
import { checkoutDependencies } from "../lib/checkout-dependencies.ts";
import { calculateCheckout, type CheckoutDependencies, type CheckoutInput } from "../lib/booking-checkout.ts";
import type { Rates } from "../lib/booking-pricing.ts";
import { quotePrivateTransfer, type TransferSelection, type TransferTariffs } from "../lib/private-transfers.ts";
import transferTariffs from "../data/transfer-tariffs.json" with { type: "json" };
import metadata from "../data/experiences/metadata.json" with { type: "json" };
import routes from "../data/experience-routes.json" with { type: "json" };
import { getCatalogRates, type RateProposal } from "./admin-pricing-catalog.ts";

export const hashCatalogArtifact = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
export const currentCatalogBaseline = hashCatalogArtifact({
  checkoutDependencies, transferTariffs, metadata, routes, rates: getCatalogRates()
});

export interface ReleasedRate extends RateProposal {
  id: string;
  revision: number;
}

export function ratesOverlap(a: ReleasedRate, b: ReleasedRate) {
  return a.id === b.id && (!a.departureTime || !b.departureTime || a.departureTime === b.departureTime)
    && (!a.effectiveThrough || b.effectiveFrom <= a.effectiveThrough)
    && (!b.effectiveThrough || a.effectiveFrom <= b.effectiveThrough);
}

function applies(rate: ReleasedRate, date: string, departure?: string) {
  return date >= rate.effectiveFrom && (!rate.effectiveThrough || date <= rate.effectiveThrough)
    && (!rate.departureTime || rate.departureTime === departure);
}

export function applyReleasedExperienceRates<T extends CheckoutDependencies>(rates: ReleasedRate[], selection: CheckoutInput,
  dependencies: T) {
  const config = structuredClone(dependencies);
  for (const rate of rates) {
    const [kind, product, mode, option, field] = rate.id.split(":");
    if (product !== selection.tourId || !applies(rate, selection.date, selection.departure)) continue;
    const value = rate.minorUnits / 100;
    if (kind === "experience" && mode === selection.mode) {
      const tour = config.tours[product];
      const prices = mode === "shared" ? tour.shared : tour.private.pricingTiers.find(tier =>
        option === `${tier.minAdults}-${tier.maxAdults}`);
      if (prices) prices[(mode === "shared" ? option : field) as keyof Rates] = value;
    } else if (kind === "extra") {
      const extra = config.extras[product]?.items.find(item => item.id === mode);
      if (extra) extra.unitPrice = value;
    } else if (kind === "age-extra") {
      const band = config.ageExtras?.experiences[product]?.items.find(item => item.id === mode)
        ?.pricing.bands.find(candidate => candidate.id === option);
      if (band) band.unitPrice = value;
    }
  }
  return config;
}

export function quoteReleasedExperience(rates: ReleasedRate[], selection: CheckoutInput, now?: Date) {
  return calculateCheckout(applyReleasedExperienceRates(rates, selection, checkoutDependencies), selection, now);
}

export function quoteReleasedTransfer(rates: ReleasedRate[], selection: TransferSelection, now?: Date) {
  const tariffs: TransferTariffs = structuredClone(transferTariffs);
  // A round trip can use different effective rates for opposite directions.
  const legs = [
    { from: selection.from, to: selection.to, date: selection.outbound.dateTime.slice(0, 10) },
    ...(selection.trip === "round-trip" && selection.returning
      ? [{ from: selection.to, to: selection.from, date: selection.returning.dateTime.slice(0, 10) }] : [])
  ];
  for (const leg of legs) {
    const route = leg.from + ":" + leg.to;
    const fare = tariffs.routes[route]?.[selection.vehicle];
    const rate = rates.find(item => item.id === `transfer:${route}:${selection.vehicle}` && applies(item, leg.date));
    if (fare && rate) fare.cents = rate.minorUnits;
  }
  for (const [city, items] of Object.entries(tariffs.extras)) {
    for (const [id, extra] of Object.entries(items)) {
      // The existing transfer quote charges guide/tickets once for the destination.
      const rate = rates.find(item => item.id === `transfer-extra:${city}:${id}` && applies(item, legs[0].date));
      if (rate) extra.cents = rate.minorUnits;
    }
  }
  return quotePrivateTransfer(selection, tariffs, now);
}
