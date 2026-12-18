import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { parseAvailabilityEdit } from "../src/server/admin-availability.ts";
import { getCategoryExperienceIds } from "../src/i18n/category-routes.mjs";
import { checkoutDependencies } from "../src/lib/checkout-dependencies.ts";
import { transferRoutes } from "../src/lib/private-transfers.ts";
import { currentCatalogBaseline } from "../src/server/private-catalog-rates.ts";
import { getCatalogRate, parseRateProposal } from "../src/server/admin-pricing-catalog.ts";
import { gitCatalogRelease } from "../src/lib/catalog-release.ts";
import { rateScope, ratesOverlap } from "../src/lib/catalog-release-rates.ts";
import { readSailing, textField } from "../src/server/liveaboard-configuration.ts";
import { readPaymentPolicy } from "../src/server/payment-terms.ts";
import { parseSupplierAction } from "../src/server/private-suppliers.ts";

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
const fields = (value, names) => record(value) && Object.keys(value).every(key => names.includes(key));
const canonical = value => {
  if (Array.isArray(value)) return value.map(canonical);
  if (!record(value)) return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
};
const digest = value => createHash("sha256").update(JSON.stringify(canonical(value))).digest("hex");
const form = (value, names) => fields(value, names) && Object.values(value).every(item => typeof item === "string")
  ? new URLSearchParams(value) : null;

const supplierFields = ["name", "status", "procedure_text"];
const rateFields = ["currency", "minorUnits", "effectiveFrom", "effectiveThrough", "departureTime"];
const products = new Set([...["activities", "tours", "diving"].flatMap(getCategoryExperienceIds), ...Object.keys(checkoutDependencies.tours), ...transferRoutes.map(route => route.id)]);
const availabilityFields = ["action", "revision", "departure", "return_date", "capacity", "minimum_party", "cutoff_hours"];
const sailingFields = ["id", "vessel", "supplier", "startsOn", "returnsOn", "boarding", "departurePort",
  "arrivalPort", "route", "capacity", "minimum", "holdMinutes", "cancellation", "cabins", "terms"];
const paymentFields = ["kind", "deposit_percentage", "deposit_minor", "deposit_after_days", "balance_before_days"];

export function reviewCommercialImport(batch, approval) {
  if (!fields(batch, ["schema", "submittedBy", "catalogRelease", "rulesBaseline", "entries"]) || batch.schema !== 1 ||
    !textField(batch.submittedBy, 120) || batch.catalogRelease !== gitCatalogRelease.id || batch.rulesBaseline !== currentCatalogBaseline ||
    !Array.isArray(batch.entries) || batch.entries.length === 0 || batch.entries.length > 150) {
    throw new Error("Invalid batch or stale Git catalog revision");
  }
  const seen = new Set();
  const supplierIds = new Set(batch.entries.filter(entry => entry?.type === "supplier" && entry.values?.status === "active" && uuid.test(entry.subject))
    .map(entry => entry.subject));
  const rates = [];
  for (const [index, entry] of batch.entries.entries()) {
    if (!fields(entry, ["type", "subject", "evidence", "values"]) ||
      !textField(entry.subject, 160) || !textField(entry.evidence, 300)) {
      throw new Error(`Invalid entry ${index + 1}`);
    }
    const { type, subject, evidence, values } = entry;
    let key = JSON.stringify([type, subject]);
    let valid = false;
    if (type === "supplier") {
      const input = form(values, supplierFields);
      input?.set("action", "profile");
      valid = uuid.test(subject) && input && parseSupplierAction(input, new Set());
    }
    if (type === "sailing") {
      const sailing = fields(values, sailingFields) && readSailing({ ...values, evidence });
      valid = sailing?.id === subject && supplierIds.has(sailing.supplier);
    }
    if (type === "experience-inventory") {
      // All edits to the same day share one optimistic revision.
      const [product, mode, date, ...extra] = subject.split("/");
      const input = form(values, availabilityFields);
      input?.set("source", evidence);
      const edit = input && !extra.length && date && (mode === "shared" || mode === "private") &&
        parseAvailabilityEdit([product, mode, date], input);
      valid = Boolean(edit);
    }
    if (type === "catalog-rate") {
      const rate = getCatalogRate(subject);
      const input = form(values, rateFields);
      const parsed = rate && input && parseRateProposal(input, rate);
      if (parsed) {
        const proposed = { id: subject, ...parsed };
        key = rateScope(proposed);
        valid = !rates.some(other => ratesOverlap(proposed, other)) && !gitCatalogRelease.rates.some(other =>
          rateScope(proposed) !== rateScope(other) && ratesOverlap(proposed, other));
        rates.push(proposed);
      }
    }
    if (type === "supplier-policy" || type === "product-policy") {
      const input = form(values, paymentFields);
      // Exercise the runtime parser without creating or persisting an approved policy.
      input?.set("approved", "yes");
      input?.set("approval_evidence", evidence);
      const knownSubject = type === "supplier-policy" ? supplierIds.has(subject)
        : products.has(subject);
      valid = knownSubject && input && readPaymentPolicy(input);
    }
    if (!valid || seen.has(key)) throw new Error(`Invalid, unsupported or conflicting entry ${index + 1}`);
    seen.add(key);
  }
  const sha256 = digest(batch);
  if (approval !== undefined && (!fields(approval, ["sha256", "reviewedBy", "evidence"]) ||
    approval.sha256 !== sha256 || !textField(approval.reviewedBy, 120) ||
    approval.reviewedBy.trim().toLowerCase() === batch.submittedBy.trim().toLowerCase() ||
    !textField(approval.evidence, 300))) {
    throw new Error("Approval must identify a separate reviewer and bind to the exact batch digest");
  }
  return { sha256, entries: batch.entries.length, review: approval ? "evidence-attached" : "pending" };
}

async function readJson(file) {
  if ((await stat(file)).size > 2_000_000) throw new Error("Review file exceeds the size limit");
  return JSON.parse(await readFile(file, "utf8"));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [batch, approval, ...extra] = process.argv.slice(2);
    if (!batch || extra.length) throw new Error("Usage: node scripts/review-commercial-import.mjs batch.json [approval.json]");
    console.log(JSON.stringify(reviewCommercialImport(await readJson(batch), approval ? await readJson(approval) : undefined)));
  } catch {
    // JSON parser diagnostics and file paths may contain private supplier information.
    console.error("Commercial review failed. Check input schema, catalog baseline, scope conflicts and approval evidence.");
    process.exitCode = 1;
  }
}
