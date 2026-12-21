import { hostingerPaymentRehearsalEnabled } from "./payment-mode.ts";
import type { Pool, RowDataPacket } from "mysql2/promise";
import { getCategoryExperienceIds } from "../i18n/category-routes.mjs";
import bookingConfig from "../data/booking-config.json" with { type: "json" };
import { getCatalogRates, rateFingerprint, type CatalogRate } from "./admin-pricing-catalog.ts";
import { checkoutDependencies } from "../lib/checkout-dependencies.ts";
import { isSeparateLiveaboard } from "../lib/booking-checkout-eligibility.ts";
import { transferRoutes, transferVehicles } from "../lib/private-transfers.ts";
import { rates as releasedRates } from "../data/catalog-release.ts";
import { addCalendarDays, getLocalDate } from "../lib/booking-availability.ts";

export type CommercialProduct = { id: string; title: string; kind: "activities" | "tours" | "diving" | "transfers"; rates: CatalogRate[] };
export type Assignment = {
  product_id: string; supplier_id: string; name: string; assignment_key: string;
  travel_date: string | null; booking_mode: string | null; departure: string | null;
  currency: string | null; minor_units: number | string | null; charging_basis: string | null; rehearsal_cost?: number | null;
};
export type Inventory = { product_id: string; capacity_slots: number; manual_slots: number; blocked_slots: number; rehearsal_slots?: number };
export type Policy = { scope: "product" | "supplier"; subject_id: string; kind: "full" | "percentage" | "fixed";
  deposit_value: number | string; deposit_after_days: number | null; balance_before_days: number; rehearsal_policy?: number };
export type Revision = { rate_id: string; revision: number; status: "draft" | "approved"; catalog_fingerprint: string };

export function commercialProducts(): CommercialProduct[] {
  const baseRates = getCatalogRates().filter(rate => rate.id.startsWith("experience:") || rate.id.startsWith("transfer:"));
  const categories = ["activities", "tours", "diving"] as const;
  const experiences: CommercialProduct[] = Object.entries(bookingConfig).flatMap(([id, product]) => {
    if (isSeparateLiveaboard(id, checkoutDependencies.tours[id])) return [];
    const kind = categories.find(category => getCategoryExperienceIds(category).includes(id));
    return [{ id, title: product.title, kind: kind ?? "tours", rates: baseRates.filter(rate => rate.product === id) }];
  });
  return [...experiences, ...transferRoutes.map(route => ({
    id: route.id, title: route.from + " to " + route.to, kind: "transfers" as const,
    rates: baseRates.filter(rate => rate.product === route.id)
  }))];
}

// Evidence of a configured record is not a promise of availability or an authorization to launch.
export function summarizeCommercialProduct(product: CommercialProduct, assignments: Assignment[], inventory: Inventory[],
  policies: Policy[], revisions: Revision[], rehearsalEnvironment = false) {
  const suppliers = assignments.filter(a => a.product_id === product.id);
  const defaults = suppliers.filter(a => a.travel_date === null);
  const defaultIds = new Set(defaults.map(a => a.supplier_id));
  const productPolicy = policies.find(p => p.scope === "product" && p.subject_id === product.id);
  const supplierPolicies = new Map(policies.filter(p => p.scope === "supplier").map(p => [p.subject_id, p]));
  const defaultPolicy = defaultIds.size === 1 ? supplierPolicies.get(defaults[0].supplier_id) : undefined;
  const datedOnly = suppliers.some(a => a.travel_date !== null);
  const capacity = inventory.find(row => row.product_id === product.id);
  const isRehearsal = (value: string | null | undefined) => /^(?:PRIVATE SIMULATION\b|REHEARSAL[-\s]|SYNTHETIC\b)/i.test(value?.trim() ?? "");
  const rehearsalEvidence = suppliers.some(a => isRehearsal(a.name) || Number(a.rehearsal_cost ?? 0) > 0) ||
    Number(productPolicy?.rehearsal_policy ?? 0) > 0 ||
    suppliers.some(a => Number(supplierPolicies.get(a.supplier_id)?.rehearsal_policy ?? 0) > 0) ||
    Number(capacity?.rehearsal_slots ?? 0) > 0;
  const gaps: string[] = [];
  if (rehearsalEnvironment || rehearsalEvidence) gaps.push("Private simulation only; verified commercial evidence required");
  if (!product.rates.length) gaps.push("No base selling rates");
  else if (product.kind === "transfers" && product.rates.length < Object.keys(transferVehicles).length) gaps.push("Missing vehicle tariff");
  if (!suppliers.length) gaps.push("No active supplier assignment");
  else if (!defaults.length) gaps.push("Only dated supplier assignments");
  else if (defaultIds.size > 1) gaps.push("Multiple default suppliers");
  if (suppliers.length && suppliers.some(a => a.minor_units === null || !a.currency)) gaps.push("Missing assignment cost");
  if (!productPolicy && !defaultPolicy) gaps.push("No unambiguous default payment policy");
  if (!productPolicy && datedOnly) gaps.push("Review dated supplier payment terms");
  if (product.kind !== "transfers" && !Number(capacity?.capacity_slots ?? 0)) gaps.push("No unblocked configured capacity slots");
  const priceRevisions = product.rates.map(rate => {
    const revision = revisions.find(r => r.rate_id === rate.id);
    return { rate, revision, currentSource: !!revision && revision.catalog_fingerprint === rateFingerprint(rate),
      released: releasedRates.filter(r => r.id === rate.id) };
  });
  if (priceRevisions.some(r => r.revision && !r.currentSource)) gaps.push("Price revision source changed");
  if (priceRevisions.some(r => r.revision?.status === "draft")) gaps.push("Price draft awaiting approval");
  return { ...product, suppliers, defaultIds, productPolicy, supplierPolicies, defaultPolicy, datedOnly, capacity,
    priceRevisions, gaps, rehearsalEvidence };
}

const params = (ids: string[]) => ids.map(() => "?").join(",");
const limit = 3000;

export async function loadCommercialReadiness(pool: Pool, products: CommercialProduct[], now = new Date()) {
  const today = getLocalDate(now, checkoutDependencies.policies.timezone);
  const start = addCalendarDays(today, 1);
  const end = addCalendarDays(today, 30);
  const rehearsalEnvironment = hostingerPaymentRehearsalEnabled();
  if (!products.length) return { start, end, rehearsalEnvironment, rows: [] };
  const ids = products.map(p => p.id);
  const rateIds = products.flatMap(p => p.rates.map(r => r.id));
  const [assignments] = await pool.execute<(Assignment & RowDataPacket)[]>(
    `SELECT a.product_id, a.supplier_id, s.name, a.assignment_key, a.booking_mode,
      DATE_FORMAT(a.travel_date, '%Y-%m-%d') AS travel_date, a.departure,
      c.currency, c.minor_units, c.charging_basis, UPPER(TRIM(c.evidence)) REGEXP '^(PRIVATE SIMULATION|REHEARSAL[- ]|SYNTHETIC)' AS rehearsal_cost
      FROM admin_supplier_assignments a JOIN admin_suppliers s USING (supplier_id)
      LEFT JOIN admin_supplier_costs c ON c.supplier_id = a.supplier_id AND c.assignment_key = a.assignment_key
        AND c.revision = (SELECT MAX(prior_cost.revision) FROM admin_supplier_costs prior_cost
          WHERE prior_cost.supplier_id = a.supplier_id AND prior_cost.assignment_key = a.assignment_key)
      WHERE a.active = TRUE AND s.status = 'active' AND a.product_id IN (${params(ids)})
        AND (a.travel_date IS NULL OR a.travel_date BETWEEN ? AND ?)
      ORDER BY a.product_id, s.name, a.assignment_key LIMIT ${limit + 1}`, [...ids, start, end]);
  if (assignments.length > limit) throw new Error("Too many assignments: narrow the review");
  const policyIds = [...new Set([...ids, ...assignments.map(a => a.supplier_id)])];
  const [policies] = await pool.execute<(Policy & RowDataPacket)[]>(
    `SELECT p.scope, p.subject_id, p.kind, p.deposit_value, p.deposit_after_days, p.balance_before_days, UPPER(TRIM(p.approval_evidence)) REGEXP '^(PRIVATE SIMULATION|REHEARSAL[- ]|SYNTHETIC)' AS rehearsal_policy
      FROM admin_payment_policy_revisions p WHERE p.subject_id IN (${params(policyIds)})
      AND p.policy_id = (SELECT MAX(prior_policy.policy_id) FROM admin_payment_policy_revisions prior_policy
        WHERE prior_policy.scope = p.scope AND prior_policy.subject_id = p.subject_id)`, policyIds);
  const [inventory] = await pool.execute<(Inventory & RowDataPacket)[]>(
    `SELECT d.product_id,
      SUM(d.capacity IS NOT NULL AND ad.blocked = FALSE) AS capacity_slots,
      SUM(d.capacity IS NULL AND ad.blocked = FALSE) AS manual_slots,
      SUM(ad.blocked = TRUE) AS blocked_slots,
      SUM(CASE WHEN UPPER(TRIM(JSON_UNQUOTE(JSON_EXTRACT(audit.change_data, '$.source'))))
        REGEXP '^(PRIVATE SIMULATION|REHEARSAL[- ]|SYNTHETIC)' THEN 1 ELSE 0 END) AS rehearsal_slots
      FROM admin_availability_departures d JOIN admin_availability_days ad
        USING (product_id, booking_mode, travel_date)
      LEFT JOIN admin_availability_audit audit ON audit.product_id = ad.product_id
        AND audit.booking_mode = ad.booking_mode AND audit.travel_date = ad.travel_date
        AND audit.revision = ad.revision
      WHERE d.product_id IN (${params(ids)}) AND d.travel_date BETWEEN ? AND ?
      GROUP BY d.product_id`, [...ids, start, end]);
  const revisions = rateIds.length ? (await pool.execute<(Revision & RowDataPacket)[]>(
    `SELECT r.rate_id, r.revision, r.status, r.catalog_fingerprint
      FROM admin_pricing_heads h JOIN admin_pricing_revisions r
      ON r.rate_id=h.rate_id AND r.revision=h.revision
      WHERE r.rate_id IN (${params(rateIds)})`, rateIds))[0] : [];
  return { start, end, rehearsalEnvironment, rows: products.map(product => summarizeCommercialProduct(product, assignments, inventory, policies, revisions, rehearsalEnvironment)) };
}
