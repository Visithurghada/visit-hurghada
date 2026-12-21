import test from "node:test";
import assert from "node:assert/strict";
import { commercialProducts, summarizeCommercialProduct, loadCommercialReadiness } from "../src/server/commercial-readiness.ts";
import { rateFingerprint } from "../src/server/admin-pricing-catalog.ts";
import { transferRoutes } from "../src/lib/private-transfers.ts";

const products = commercialProducts();
const activity = products.find(p => p.id === "3072");
const transfer = products.find(p => p.id === "airport:hurghada");
const assignment = { product_id: "3072", supplier_id: "supplier-a", name: "Supplier A", assignment_key: "3072",
  travel_date: null, booking_mode: null, departure: null, currency: "EUR", minor_units: "4321", charging_basis: "per guest" };
const policy = { scope: "supplier", subject_id: "supplier-a", kind: "percentage",
  deposit_value: 2500, deposit_after_days: 0, balance_before_days: 1 };
const capacity = { product_id: "3072", capacity_slots: 1, manual_slots: 2, blocked_slots: 3 };

test("readiness catalogue includes distinct directional transfers and excludes Liveaboard", () => {
  assert.ok(activity && transfer);
  assert.equal(products.filter(p => p.kind === "transfers").length, transferRoutes.length);
  assert.ok(products.some(p => p.id === "hurghada:airport"));
  assert.ok(!products.some(p => p.id === "11911"));
  assert.equal(new Set(products.map(p => p.id)).size, products.length);
  assert.equal(transfer.rates.length, 2);
});

test("recorded product evidence shows gaps without treating missing data as zero or approval", () => {
  const absent = summarizeCommercialProduct(activity, [], [], [], []);
  assert.ok(absent.gaps.includes("No active supplier assignment"));
  assert.ok(absent.gaps.includes("No unambiguous default payment policy"));
  assert.ok(absent.gaps.includes("No unblocked configured capacity slots"));
  const notAvailable = summarizeCommercialProduct(activity, [{ ...assignment, minor_units: null }], [{ ...capacity, capacity_slots: 0 }], [policy], []);
  assert.ok(notAvailable.gaps.includes("Missing assignment cost"));
  assert.ok(notAvailable.gaps.includes("No unblocked configured capacity slots"));
  const configured = summarizeCommercialProduct(activity, [{ ...assignment, minor_units: 0 }], [capacity], [policy], []);
  assert.equal(configured.defaultPolicy, policy);
  assert.equal(configured.gaps.length, 0);
  assert.equal(configured.capacity.blocked_slots, 3);
  assert.ok(configured.priceRevisions.every(r => !r.revision));
  assert.ok(!summarizeCommercialProduct(transfer, [], [], [], []).gaps.includes("No unblocked configured capacity slots"));
});

test("payment-policy override takes precedence, and ambiguous or dated assignments require review", () => {
  const other = { ...assignment, supplier_id: "supplier-b", name: "Supplier B" };
  const ambiguous = summarizeCommercialProduct(activity, [assignment, other], [capacity], [policy], []);
  assert.ok(ambiguous.gaps.includes("Multiple default suppliers"));
  assert.ok(ambiguous.gaps.includes("No unambiguous default payment policy"));
  const override = { ...policy, scope: "product", subject_id: activity.id, kind: "full", deposit_value: 0, deposit_after_days: null };
  const dated = { ...other, travel_date: "2027-01-03", booking_mode: "private", departure: "05:00" };
  const review = summarizeCommercialProduct(activity, [assignment, dated], [capacity], [policy], []);
  assert.ok(review.gaps.includes("Review dated supplier payment terms"));
  const covered = summarizeCommercialProduct(activity, [assignment, dated], [capacity], [policy, override], []);
  assert.equal(covered.productPolicy, override);
  assert.ok(!covered.gaps.includes("Review dated supplier payment terms"));
  const datedOnly = summarizeCommercialProduct(activity, [dated], [capacity], [override], []);
  assert.ok(datedOnly.gaps.includes("Only dated supplier assignments"));
});

test("pricing revisions distinguish stale source, drafts and approved revisions", () => {
  const rate = activity.rates[0];
  const revision = { rate_id: rate.id, revision: 1, status: "draft", catalog_fingerprint: "wrong" };
  const stale = summarizeCommercialProduct(activity, [assignment], [capacity], [policy], [revision]);
  assert.ok(stale.gaps.includes("Price revision source changed"));
  assert.ok(stale.gaps.includes("Price draft awaiting approval"));
  const approved = summarizeCommercialProduct(activity, [assignment], [capacity], [policy],
    [{ ...revision, status: "approved", catalog_fingerprint: rateFingerprint(rate) }]);
  assert.ok(approved.priceRevisions.find(r => r.rate.id === rate.id).currentSource);
  assert.ok(!approved.gaps.includes("Price draft awaiting approval"));
});

test("query is read-only, scoped to selected products and bounded 30-day future window", async () => {
  const calls = [];
  const replies = [[assignment], [policy], [capacity], []];
  const pool = { async execute(sql, values) {
    calls.push({ sql, values });
    return [replies.shift()];
  } };
  const report = await loadCommercialReadiness(pool, [activity], new Date("2026-12-21T23:30:00Z"));
  assert.equal(report.start, "2026-12-23"); // already Dec 22 in Egypt
  assert.equal(report.end, "2027-01-21");
  assert.equal(report.rows.length, 1);
  assert.ok(calls.every(call => /^SELECT\b/.test(call.sql)));
  assert.ok(calls.every(call => !/booking_requests|customer|password/.test(call.sql)));
  assert.deepEqual(calls[0].values, ["3072", report.start, report.end]);
  assert.match(calls[0].sql, /a.active = TRUE AND s.status = 'active'/);
  assert.match(calls[0].sql, /LIMIT 3001/);
  assert.ok(calls[1].values.includes("supplier-a"));
  const oversized = { async execute() { return [Array(3001).fill(assignment)]; } };
  await assert.rejects(loadCommercialReadiness(oversized, [activity]), /narrow the review/);
});

test("synthetic supplier, cost, terms or inventory remain commercial evidence gaps", () => {
  const cases = [
    [[{ ...assignment, name: "PRIVATE SIMULATION - Parasailing supplier" }], [capacity], [policy]],
    [[{ ...assignment, rehearsal_cost: 1 }], [capacity], [policy]],
    [[assignment], [capacity], [{ ...policy, rehearsal_policy: 1 }]],
    [[assignment], [{ ...capacity, rehearsal_slots: 1 }], [policy]]
  ];
  for (const [suppliers, inventory, policies] of cases) {
    const row = summarizeCommercialProduct(activity, suppliers, inventory, policies, []);
    assert.equal(row.rehearsalEvidence, true);
    assert.ok(row.gaps.includes("Private simulation only; verified commercial evidence required"));
    assert.equal(row.defaultPolicy.kind, "percentage");
  }
  const isolated = summarizeCommercialProduct(activity, [assignment], [capacity], [policy], [], true);
  assert.ok(isolated.gaps.includes("Private simulation only; verified commercial evidence required"));
  assert.equal(isolated.rehearsalEvidence, false);
});

test("hosted inventory permits only pre-seeded rehearsal slots; ordinary hosted staging stays closed", async () => {
  const { inventoryEnabled, rehearsalAvailabilityProduct, saveAvailability } = await import("../src/server/admin-availability.ts");
  const env = {
    VH_HOSTINGER_BOOKING_RUNTIME: "https://booking-payment-test.example.test",
    VH_HOSTINGER_PAYMENT_REHEARSAL: "0", BOOKING_DB_HOST: "127.0.0.1",
    BOOKING_DB_NAME: "vhbookingpay", BOOKING_INVENTORY_ENABLED: "1"
  };
  const old = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]]));
  Object.assign(process.env, env);
  try {
    assert.equal(inventoryEnabled(), false);
    process.env.VH_HOSTINGER_PAYMENT_REHEARSAL = "1";
    assert.equal(inventoryEnabled(), true);
    assert.ok(rehearsalAvailabilityProduct("11809", "shared"));
    assert.ok(rehearsalAvailabilityProduct("3072", "shared"));
    assert.ok(!rehearsalAvailabilityProduct("3072", "private"));
    assert.ok(!rehearsalAvailabilityProduct("11911", "shared"));
    const edit = { action: "capacity", revision: 1, source: "REHEARSAL-TEST", departure: "09:00", returnDate: null,
      settings: { capacity: 6, minimum_party: 1, cutoff_hours: 24 } };
    const day = ["11809", "shared", "2026-12-28"];
    for (const [name, rows, patch, selection] of [
      ["non-rehearsal source", [], { source: "Real supplier" }, day],
      ["other product", [], {}, ["11911", "shared", day[2]]],
      ["missing day", [[]], {}, day],
      ["missing audit provenance", [[{ blocked: 0, revision: 1 }], []], {}, day],
      ["different seed actor", [[{ blocked: 0, revision: 1 }], [{ operator_id: "other", source: "REHEARSAL-COMMERCIAL-CI" }]], {}, day],
      ["unseeded departure", [[{ blocked: 0, revision: 1 }], [{ operator_id: "synthetic-commercial-fixture", source: "REHEARSAL-COMMERCIAL-CI" }], []], {}, day]
    ]) {
      const statements = [];
      let released = false;
      const connection = { async query() {}, async beginTransaction() {}, async rollback() {}, release() { released = true; },
        async execute(sql) { statements.push(sql); return [rows.shift() ?? []]; } };
      assert.equal(await saveAvailability({ async getConnection() { return connection; } }, selection, { ...edit, ...patch }, "fixture-admin"), "rehearsal-scope", name);
      assert.ok(statements.every(statement => statement.startsWith("SELECT")), name);
      assert.ok(released);
    }
  } finally {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
