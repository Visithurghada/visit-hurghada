import assert from "node:assert/strict";
import { reviewCommercialImport } from "./review-commercial-import.mjs";
import { getCatalogRates } from "../src/server/admin-pricing-catalog.ts";
import { gitCatalogRelease } from "../src/lib/catalog-release.ts";
import { currentCatalogBaseline } from "../src/server/private-catalog-rates.ts";

const supplier = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const rate = getCatalogRates().find(item => item.id.startsWith("experience:"));
const day = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
const batch = {
  schema: 1, submittedBy: "fixture-operator", catalogRelease: gitCatalogRelease.id, rulesBaseline: currentCatalogBaseline,
  entries: [
    { type: "supplier", subject: supplier, evidence: "SYNTHETIC", values: { name: "Synthetic Supplier", status: "active", procedure_text: "Fixture only" } },
    { type: "catalog-rate", subject: rate.id, evidence: "SYNTHETIC", values: {
      currency: rate.currency, minorUnits: String(rate.minorUnits), effectiveFrom: day
    } },
    { type: "supplier-policy", subject: supplier, evidence: "SYNTHETIC", values: {
      kind: "fixed", deposit_minor: "100", deposit_after_days: "3", balance_before_days: "10"
    } },
    { type: "product-policy", subject: rate.product, evidence: "SYNTHETIC", values: {
      kind: "percentage", deposit_percentage: "12.5", deposit_after_days: "2", balance_before_days: "10"
    } },
    { type: "sailing", subject: "synthetic-sailing", evidence: "SYNTHETIC", values: {
      id: "synthetic-sailing", vessel: "synthetic-vessel", supplier, startsOn: day,
      returnsOn: new Date(Date.now() + 33 * 86400000).toISOString().slice(0, 10),
      boarding: "09:00", departurePort: "Fixture", arrivalPort: "Fixture", route: ["Fixture stop"], capacity: 2,
      minimum: 1, holdMinutes: 30, cancellation: "Fixture only",
      cabins: [{ id: "fixture-cabin", deck: "Deck", category: "twin", berths: 2, sharing: "compatible" }],
      terms: { rates: [{ category: "twin", perGuest: 1234, singleSupplement: 456 }], fees: [], extras: [], offers: [] }
    } }
  ]
};
const review = reviewCommercialImport(batch);
assert.equal(review.review, "pending");
const approval = { sha256: review.sha256, reviewedBy: "fixture-reviewer", evidence: "Review ticket fixture" };
assert.equal(reviewCommercialImport(batch, approval).review, "evidence-attached");
assert.equal(reviewCommercialImport(Object.fromEntries(Object.entries(batch).reverse())).sha256, review.sha256);
assert.throws(() => reviewCommercialImport(batch, { ...approval, reviewedBy: " FIXTURE-OPERATOR " }), /separate reviewer/);
const changed = structuredClone(batch);
changed.entries[0].values.name = "Changed synthetic supplier";
assert.throws(() => reviewCommercialImport(changed, approval), /exact batch digest/);
assert.throws(() => reviewCommercialImport({ ...batch, rulesBaseline: "stale" }), /stale Git catalog/);
assert.throws(() => reviewCommercialImport({ ...batch, entries: [...batch.entries, batch.entries[1]] }), /conflicting entry/);

for (const [index, field, value] of [
  [0, "status", "inactive"], [1, "currency", "USD"], [2, "deposit_minor", "0"],
  [3, "deposit_percentage", "100"], [4, "capacity", 10], [4, "supplier", "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"]
]) {
  const invalid = structuredClone(batch);
  invalid.entries[index].values[field] = value;
  assert.throws(() => reviewCommercialImport(invalid), /unsupported or conflicting entry/);
}
console.log("Commercial imports preserve the source baseline, validate related records and bind independent review to the exact batch.");
