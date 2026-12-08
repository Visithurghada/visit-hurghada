import { createHash } from "node:crypto";
import { checkoutDependencies } from "../lib/checkout-dependencies.ts";
import { calculateCheckout, type CheckoutInput } from "../lib/booking-checkout.ts";
import { applies, mergeCatalogRates, type ReleasedRate } from "../lib/catalog-release-rates.ts";
import { gitCatalogRelease } from "../lib/catalog-release.ts";
import { quotePrivateTransfer, type TransferSelection, type TransferTariffs } from "../lib/private-transfers.ts";
import transferTariffs from "../data/transfer-tariffs.json" with { type: "json" };
import metadata from "../data/experiences/metadata.json" with { type: "json" };
import routes from "../data/experience-routes.json" with { type: "json" };
import { getCatalogRates } from "./admin-pricing-catalog.ts";

export const hashCatalogArtifact = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
export const currentCatalogBaseline = hashCatalogArtifact({
  checkoutDependencies, transferTariffs, metadata, routes, release: gitCatalogRelease, rates: getCatalogRates()
});

export { ratesOverlap } from "../lib/catalog-release-rates.ts";
export type { ReleasedRate } from "../lib/catalog-release-rates.ts";

export const releasedCatalogRates = (rates: readonly ReleasedRate[]) => mergeCatalogRates(gitCatalogRelease.rates, rates);

export function quoteReleasedExperience(rates: ReleasedRate[], selection: CheckoutInput, now?: Date) {
  return calculateCheckout({ ...checkoutDependencies, catalogRates: releasedCatalogRates(rates) }, selection, now);
}

export function quoteReleasedTransfer(rates: ReleasedRate[], selection: TransferSelection, now?: Date) {
  rates = releasedCatalogRates(rates);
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
