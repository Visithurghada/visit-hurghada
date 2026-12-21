import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { connectBookingDatabase } from "../../src/server/booking-database.ts";
import { reviewTransferBooking } from "../../src/server/transfer-booking-review.ts";
import { getAdminBooking } from "../../src/server/booking-admin-data.ts";
import { publishPaymentPolicy, readPaymentPolicy, resolvePaymentTerms } from "../../src/server/payment-terms.ts";
import { appendManualPaymentEvent, getFlexiblePayment } from "../../src/server/flexible-manual-payments.ts";
import { bookingPdfModel, renderBookingPdf } from "../../src/server/booking-pdfs.ts";
import { flexiblePaymentWritesAllowed, manualPaymentScope } from "../../src/server/payment-mode.ts";

assert.equal(process.env.BOOKING_DB_HOST, "127.0.0.1");
assert.equal(process.env.BOOKING_DB_NAME, "vhbookingpay");
assert.equal(process.env.CI, "true");
process.env.VH_HOSTINGER_BOOKING_RUNTIME = "https://payment-rehearsal.invalid";
process.env.VH_HOSTINGER_PAYMENT_REHEARSAL = "1";
assert.equal(manualPaymentScope(), null);
assert.equal(flexiblePaymentWritesAllowed(), true);

const pool = connectBookingDatabase();
try {
  const fixtures = [
    { kind: "full", deposit: 0, form: {} },
    { kind: "percentage", deposit: 300, form: { deposit_percentage: "25", deposit_after_days: "0" } },
    { kind: "fixed", deposit: 500, form: { deposit_minor: "500", deposit_after_days: "0" } }
  ]; // Synthetic policy arithmetic only.
  for (const { kind, deposit, form } of fixtures) {
    const [[{ reference }]] = await pool.execute("SELECT reference FROM booking_requests WHERE request_key=?",
      ["hostinger-payment-rehearsal-" + kind]);
    const pending = await getAdminBooking(pool, reference);
    const policy = readPaymentPolicy(new URLSearchParams({
      kind, approval_evidence: "REHEARSAL-" + kind, approved: "yes", balance_before_days: "0", ...form
    }));
    assert.ok(policy);
    await publishPaymentPolicy(pool, "product", "airport:hurghada", policy, "fixture-admin");
    const terms = await resolvePaymentTerms(pool, pending.request);
    assert.equal(terms.depositMinor, deposit);
    assert.equal((await reviewTransferBooking(pool, "approve", reference)).status, "availability-confirmation-required");
    assert.equal((await reviewTransferBooking(pool, "approve", reference, { availabilityConfirmed: true,
      acceptedPaymentPolicy: terms.policyId })).status, "approved");

    const payment = (part, amount) => ({ kind: "payment", amount, related: null, reason: "",
      evidence: "REHEARSAL-" + kind.toUpperCase() + "-" + part });
    const first = payment("FIRST", deposit || terms.totalMinor);
    assert.equal(await appendManualPaymentEvent(pool, reference, { ...first, evidence: "LIVE-PAYMENT-1" }, "fixture-admin"), "invalid");
    assert.equal(await appendManualPaymentEvent(pool, reference, first, "fixture-admin"), "recorded");
    assert.equal(await appendManualPaymentEvent(pool, reference, first, "fixture-admin"), "duplicate");
    if (deposit) {
      const partial = await getFlexiblePayment(pool, reference);
      assert.equal(partial.summary.payment_status, "partially-paid");
      assert.equal(Number(partial.summary.outstanding_minor), terms.totalMinor - deposit);
      assert.equal(await appendManualPaymentEvent(pool, reference,
        payment("BALANCE", terms.totalMinor - deposit), "fixture-admin"), "recorded");
    }
    const paid = await getFlexiblePayment(pool, reference);
    assert.equal(paid.summary.payment_status, "fully-paid");
    for (const entry of paid.entries) {
      assert.equal(await appendManualPaymentEvent(pool, reference, {
        kind: "refund", related: Number(entry.event_id), amount: Number(entry.delta_minor),
        evidence: "REHEARSAL-REFUND-" + entry.event_id, reason: "Synthetic refund"
      }, "fixture-admin"), "recorded");
    }
    const refunded = await getFlexiblePayment(pool, reference);
    assert.equal(refunded.summary.payment_status, "refunded");
    assert.equal(Number(refunded.summary.net_minor), 0);
    for (const [language, title] of [["en", "Payment receipt"], ["de", "Zahlungsbeleg"]]) {
      const pdf = await renderBookingPdf(bookingPdfModel("receipt", language, reference, pending.request, null, null, refunded));
      const text = execFileSync("pdftotext", ["-", "-"], { input: pdf, encoding: "utf8" });
      assert.ok(text.includes(title) && text.includes("PRIVATE SIMULATION") && text.includes(reference));
    }
  }
  await pool.execute(`INSERT INTO booking_requests (request_key, reference, intent_hash, received_at, payload)
    SELECT 'hostinger-negative-control', UUID(), intent_hash, received_at, payload
    FROM booking_requests WHERE request_key='hostinger-payment-rehearsal-full'`);
  const [[{ reference: control }]] = await pool.execute("SELECT reference FROM booking_requests WHERE request_key='hostinger-negative-control'");
  assert.equal((await reviewTransferBooking(pool, "approve", control, { availabilityConfirmed: true })).status, "not-found");
  assert.equal(await appendManualPaymentEvent(pool, control, {
    kind: "payment", amount: 1, related: null, reason: "", evidence: "REHEARSAL-CONTROL"
  }, "fixture-admin"), "invalid");
  assert.equal(await getFlexiblePayment(pool, control), null);
  process.env.VH_HOSTINGER_PAYMENT_REHEARSAL = "0";
  assert.equal(flexiblePaymentWritesAllowed(), false);
  console.log("Isolated manual payments passed full, percentage and fixed terms, partial balances, duplicates, refunds and bilingual test receipts.");
} finally {
  await pool.end();
}
