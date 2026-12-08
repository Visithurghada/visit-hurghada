import type { CheckoutDependencies, CheckoutInput } from "./booking-checkout.ts";
import type { Rates } from "./booking-pricing.ts";

export interface ReleasedRate {
  id: string;
  currency: "EUR";
  minorUnits: number;
  effectiveFrom: string;
  effectiveThrough: string | null;
  departureTime: string | null;
  revision: number;
}

export const rateScope = (rate: ReleasedRate) =>
  JSON.stringify([rate.id, rate.effectiveFrom, rate.effectiveThrough, rate.departureTime]);

export function mergeCatalogRates(base: readonly ReleasedRate[], replacement: readonly ReleasedRate[]) {
  const merged = new Map([...base, ...replacement].map(rate => [rateScope(rate), rate]));
  return [...merged.keys()].sort().map(key => merged.get(key)!);
}

export function ratesOverlap(a: ReleasedRate, b: ReleasedRate) {
  return a.id === b.id && (!a.departureTime || !b.departureTime || a.departureTime === b.departureTime)
    && (!a.effectiveThrough || b.effectiveFrom <= a.effectiveThrough)
    && (!b.effectiveThrough || a.effectiveFrom <= b.effectiveThrough);
}

export function applies(rate: ReleasedRate, date: string, departure?: string) {
  return date >= rate.effectiveFrom && (!rate.effectiveThrough || date <= rate.effectiveThrough)
    && (!rate.departureTime || rate.departureTime === departure);
}

export function applyReleasedExperienceRates<T extends CheckoutDependencies>(rates: readonly ReleasedRate[], selection: Pick<CheckoutInput, "tourId" | "mode" | "date" | "departure">,
  dependencies: T) {
  if (!rates.length || !selection || typeof selection.date !== "string") return dependencies;
  const config = structuredClone(dependencies);
  for (const rate of rates) {
    const [kind, product, mode, option, field] = rate.id.split(":");
    if (product !== selection.tourId || !applies(rate, selection.date, selection.departure)) continue;
    const value = rate.minorUnits / 100;
    if (kind === "experience" && mode === selection.mode) {
      const tour = config.tours[product];
      if (!tour) continue;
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
