import test from "node:test";
import assert from "node:assert/strict";
import { listAdminBookings } from "../src/server/booking-admin-data.ts";
import { reviewCustomerChange, getCustomerChanges } from "../src/server/customer-portal.ts";

const filters = { query: "", product: "", status: "", page: 1 };
const reference = "a05aef4e-0a3e-4ddb-8c98-b8ce7fe95a0a";
const change = "1810119d-4347-4d9b-a850-5775eb49e48c";
function fakePool(result) {
  const calls = [];
  return { calls, pool: { execute: async (sql, args) => { calls.push({ sql, args }); return [result]; } } };
}

test("ordinary booking list does not query customer change records", async () => {
  const { calls, pool } = fakePool([]);
  assert.deepEqual(await listAdminBookings(pool, filters), { rows: [], more: false });
  assert.doesNotMatch(calls[0].sql, /customer_booking_changes/);
  assert.deepEqual(calls[0].args, ["%", "", "", "", "", 0]);
});

test("open queue filters are parameterized, oldest first, and omit private notes", async () => {
  const rows = Array.from({ length: 26 }, (_, n) => ({ reference: String(n), modifications: 1, cancellations: 0 }));
  const { calls, pool } = fakePool(rows);
  const result = await listAdminBookings(pool, { ...filters, query: "A05", product: "experience",
    status: "approved", page: 2, changes: "modify" });
  assert.equal(result.rows.length, 25);
  assert.equal(result.more, true);
  assert.match(calls[0].sql, /reviewed_at IS NULL/);
  assert.match(calls[0].sql, /ORDER BY c.oldest_request ASC, r.reference/);
  assert.match(calls[0].sql, /JSON_QUERY\(r.payload, '\$.liveaboard'\) IS NULL/);
  assert.doesNotMatch(calls[0].sql, /customer_note|reviewed_by|firstName|email/);
  assert.deepEqual(calls[0].args.slice(0, 7), ["modify", "modify", "a05%", "experience", "experience", "approved", "approved"]);
  assert.ok(calls[0].args.includes("11911"));
  assert.equal(calls[0].args.at(-1), 25);
});

test("invalid change filters fail without querying the database", async () => {
  const { calls, pool } = fakePool([]);
  for (const changes of ["reviewed", "cancel' OR 1=1", "ALL"]) {
    assert.equal(await listAdminBookings(pool, { ...filters, changes }), null);
  }
  assert.equal(calls.length, 0);
});

test("review is scoped to an exact open request, with no silent stale success", async () => {
  const accepted = fakePool({ affectedRows: 1 });
  assert.equal(await reviewCustomerChange(accepted.pool, reference, change, "reviewer"), true);
  assert.match(accepted.calls[0].sql, /r.reference=\? AND c.change_id=\? AND c.reviewed_at IS NULL/);
  assert.deepEqual(accepted.calls[0].args, ["reviewer", reference, change]);
  assert.doesNotMatch(accepted.calls[0].sql, /booking_manual|booking_decisions|admin_availability/);
  const stale = fakePool({ affectedRows: 0 });
  assert.equal(await reviewCustomerChange(stale.pool, reference, change, "reviewer"), false);
  assert.equal(await reviewCustomerChange(stale.pool, reference, "bad", "reviewer"), false);
  assert.equal(stale.calls.length, 1);
});

test("open requests remain visible before the bounded reviewed history", async () => {
  const { calls, pool } = fakePool([]);
  await getCustomerChanges(pool, reference);
  assert.match(calls[0].sql, /ORDER BY \(c.reviewed_at IS NOT NULL\), c.requested_at DESC, c.change_id LIMIT 50/);
  assert.match(calls[0].sql, /c.reviewed_by/);
});
