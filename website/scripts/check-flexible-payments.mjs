import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { calculatePaymentTerms } from "../src/server/payment-terms.ts";

export async function checkFlexiblePayments({ pool, origin, admin, reviewer, browser, seed, supplierId, legacyUnpaid }) {
  const transfers = await Promise.all([
    seed("transfer", "en"), seed("transfer", "de", "shared", true), seed("transfer", "en")
  ]);
  const [percentage, fixed, full] = transfers;
  const root = origin + "/admin/bookings/";
  const suppliers = origin + "/admin/suppliers/";
  const formPost = (page, url, form, csrf) => page.request.post(url, {
    headers: { Origin: origin }, form: { csrf, ...form }, maxRedirects: 0
  });
  const supplierPost = async (path, form) => {
    await admin.goto(path);
    const csrf = await admin.locator('form:has(input[value="approve-payment-policy"]) input[name=csrf]').inputValue();
    return formPost(admin, path, { action: "approve-payment-policy", deposit_eur: "", ...form }, csrf);
  };
  const approve = async (reference, overrides = {}) => {
    const url = root + reference + "/";
    const response = await reviewer.goto(url);
    assert.equal(response.status(), 200, "Booking review should render even without an approved policy");
    const csrf = await reviewer.locator(".decision input[name=csrf]").inputValue({ timeout: 3000 });
    const selection = reviewer.locator('input[name="payment_policy"]');
    const policy = await selection.count() ? await selection.inputValue() : "";
    return formPost(reviewer, url, { action: "approve", availability: "confirmed",
      payment_terms_accepted: "yes", payment_policy: policy, ...overrides }, csrf);
  };
  const approvedPolicy = { balance_before_days: "2", deposit_after_days: "1",
    approval_evidence: "Isolated fixture only", approved: "yes" };
  assert.equal((await approve(percentage)).status(), 409);
  await pool.execute(`INSERT INTO admin_supplier_assignments
    (supplier_id,assignment_key,product_id) VALUES (?,?,?)`, [supplierId, "airport:hurghada", "airport:hurghada"]);

  assert.equal((await supplierPost(suppliers + supplierId + "/", {
    ...approvedPolicy, kind: "percentage", deposit_percentage: "25,00", approved: ""
  })).status(), 422);
  assert.equal((await supplierPost(suppliers + supplierId + "/", {
    ...approvedPolicy, kind: "percentage", deposit_percentage: "25,00"
  })).status(), 303);
  assert.equal((await approve(percentage, { payment_terms_accepted: "" })).status(), 409);
  assert.equal((await approve(percentage)).status(), 303);
  assert.equal((await supplierPost(suppliers, {
    ...approvedPolicy, kind: "fixed", product: "airport:hurghada", deposit_minor: "600"
  })).status(), 422, "stale cents policy must fail");
  assert.equal((await supplierPost(suppliers, {
    ...approvedPolicy, kind: "fixed", product: "airport:hurghada", deposit_eur: "6.00"
  })).status(), 303);
  assert.equal((await approve(fixed, { payment_policy: "1" })).status(), 409);
  assert.equal((await approve(fixed)).status(), 303);
  assert.equal((await supplierPost(suppliers, {
    ...approvedPolicy, kind: "full", product: "airport:hurghada"
  })).status(), 303);
  assert.equal((await approve(full)).status(), 303);

  async function summary(reference) {
    const [[row]] = await pool.execute(
      "SELECT p.* FROM booking_requests r JOIN booking_flexible_payment_summary p USING(request_key) WHERE reference=?", [reference]);
    return row;
  }
  const percentageTerms = await summary(percentage);
  const fixedTerms = await summary(fixed);
  const fullTerms = await summary(full);
  assert.equal(Number(percentageTerms.deposit_minor), Math.round(Number(percentageTerms.total_minor) / 4));
  assert.equal(Number(fixedTerms.deposit_minor), 600);
  assert.equal(Number(fullTerms.deposit_minor), 0);
  assert.equal(fullTerms.deposit_due, null);
  assert.ok(fixedTerms.deposit_due < fixedTerms.balance_due);
  assert.equal(fixedTerms.payment_status, "unpaid");
  assert.notEqual(fixedTerms.policy_id, fullTerms.policy_id);
  const sample = calculatePaymentTerms({ kind: "percentage", depositValue: 5000,
    depositAfterDays: 0, balanceBeforeDays: 1 }, 101, new Date("2031-02-01T10:00:00Z"), "2031-02-03", "10:00");
  assert.equal(sample.depositMinor, 51);
  assert.equal(calculatePaymentTerms({ kind: "fixed", depositValue: 101, depositAfterDays: 0,
    balanceBeforeDays: 1 }, 101, new Date("2031-02-01T10:00:00Z"), "2031-02-03", "10:00"), null);
  const clock = await pool.getConnection();
  try {
    await clock.query("SET timestamp = ?", [Math.floor(fixedTerms.deposit_due.getTime() / 1000) + 60]);
    const [[late]] = await clock.execute(
      "SELECT payment_status FROM booking_requests r JOIN booking_flexible_payment_summary p USING(request_key) WHERE reference=?", [fixed]);
    assert.equal(late.payment_status, "overdue");
  } finally {
    try { await clock.query("SET timestamp = DEFAULT"); } finally { clock.release(); }
  }

  // Re-run the additive migration with a payment from the pre-event schema already present.
  await pool.execute(`INSERT INTO booking_manual_payments
    SELECT r.request_key, JSON_VALUE(r.payload, '$.quotation.totalCents'), 'EUR',
      'CI-HISTORIC-RECEIPT', 'historic fixture', '2020-01-01 12:00:00.000'
    FROM booking_requests r WHERE r.reference = ?`, [legacyUnpaid]);
  const migration = await readFile(new URL("../database/flexible-manual-payments.sql", import.meta.url), "utf8");
  for (let attempt = 0; attempt < 2; attempt++) {
    for (const statement of migration.split(";").map(value => value.trim()).filter(Boolean)) await pool.query(statement);
  }
  const [[historic]] = await pool.query(`SELECT p.recorded_by, p.recorded_at FROM booking_manual_payments p
    JOIN booking_manual_evidence e USING(evidence_ref,request_key) WHERE p.evidence_ref = 'CI-HISTORIC-RECEIPT'`);
  assert.equal(historic.recorded_by, "historic fixture");
  assert.equal(historic.recorded_at.toISOString(), "2020-01-01T12:00:00.000Z");

  const fixedPage = root + fixed + "/";
  const eventForm = { action: "append-payment-event", kind: "payment", amount_eur: "6.00",
    evidence: "ci-flex-deposit", reason: "", verified: "yes" };
  await admin.goto(fixedPage);
  await reviewer.goto(fixedPage);
  const csrf = await admin.locator("form:has(button[value=append-payment-event]) input[name=csrf]").inputValue();
  const reviewerCsrf = await reviewer.locator("input[name=csrf]").first().inputValue();
  const event = (overrides = {}, url = fixedPage) => formPost(admin, url, { ...eventForm, ...overrides }, csrf);
  assert.equal((await formPost(reviewer, fixedPage, eventForm, reviewerCsrf)).status(), 403);
  assert.equal((await event({ csrf: "invalid" })).status(), 403);
  assert.equal((await event({ amount: "600" })).status(), 422, "stale cents form must fail");
  assert.equal((await event({ amount_eur: "6.001" })).status(), 422);
  assert.equal((await event({ evidence: "CI-LEDGER-0001" })).status(), 409, "legacy accounting reference cannot be reused");
  assert.equal((await event({ evidence: "CI-HISTORIC-RECEIPT" })).status(), 409, "migrated accounting reference cannot be reused");
  const duplicate = await Promise.all([event(), event({ evidence: "CI-FLEX-DEPOSIT" })]);
  assert.deepEqual(duplicate.map(response => response.status()), [303, 303]);
  assert.equal((await event({ amount_eur: "6.01" })).status(), 409);
  assert.equal((await summary(fixed)).payment_status, "partially-paid");
  const balance = Number(fixedTerms.total_minor) - 600;
  assert.equal(Number((await summary(fixed)).outstanding_minor), balance);
  const races = await Promise.all(["a", "b"].map(suffix => event({ amount_eur: (balance / 100).toFixed(2), evidence: "ci-flex-balance-" + suffix })));
  assert.deepEqual(races.map(response => response.status()).sort(), [303, 422]);
  assert.equal((await summary(fixed)).payment_status, "fully-paid");

  const [history] = await pool.execute(`SELECT e.event_id,e.delta_minor
    FROM booking_requests r JOIN booking_manual_payment_events e USING(request_key) WHERE r.reference=? ORDER BY event_id`, [fixed]);
  assert.equal(history.length, 2, "duplicate and overpayment races cannot add ledger rows");
  const [depositEvent, balanceEvent] = history;
  const refund = { kind: "refund", related: String(depositEvent.event_id), amount_eur: "6,00", reason: "Synthetic return",
    evidence: "ci-flex-refund-deposit" };
  assert.equal((await event({ ...refund, related: String(balanceEvent.event_id) }, root + full + "/")).status(), 422);
  assert.equal((await event(refund)).status(), 303);
  assert.equal((await event({ ...refund, evidence: "ci-flex-refund-again" })).status(), 422);
  const [[refundRow]] = await pool.execute("SELECT event_id FROM booking_manual_payment_events WHERE evidence_ref=?", ["CI-FLEX-REFUND-DEPOSIT"]);
  const correction = { kind: "correction", amount_eur: "", related: String(refundRow.event_id), reason: "Synthetic duplicate refund correction",
    evidence: "ci-flex-correction" };
  assert.equal((await event(correction)).status(), 303);
  assert.equal((await event({ ...correction, evidence: "ci-flex-correction-again" })).status(), 422);
  assert.equal((await summary(fixed)).payment_status, "fully-paid");
  assert.equal((await event({ ...refund, evidence: "ci-flex-final-deposit-refund" })).status(), 303);
  assert.equal((await event({ ...refund, related: String(balanceEvent.event_id), amount_eur: (balance / 100).toFixed(2),
    evidence: "ci-flex-final-balance-refund" })).status(), 303);
  assert.equal((await summary(fixed)).payment_status, "refunded");
  assert.equal(Number((await summary(fixed)).outstanding_minor), 0);
  assert.equal((await event({ evidence: "ci-flex-after-refund" })).status(), 422);
  assert.equal((await summary(fixed)).policy_id, fixedTerms.policy_id);

  await admin.goto(root + "?payment=refunded");
  assert.match(await admin.locator(".bookings").textContent(), new RegExp(fixed));
  await admin.goto(fixedPage);
  assert.match(await admin.locator("main").textContent(), /CI-FLEX-CORRECTION.*administrator|administrator.*CI-FLEX-CORRECTION/s);
  await admin.getByRole("button", { name: "Issue one-time code" }).click();
  const code = await admin.locator("#customer-access-code").textContent();
  const customer = await browser.newContext({ ignoreHTTPSErrors: true });
  const portal = origin + "/en/manage-booking/";
  assert.equal((await formPost({ request: customer.request }, portal, { action: "login", reference: fixed, code }, "")).status(), 303);
  const english = await (await customer.request.get(portal)).text();
  assert.match(english, /Agreed payment terms/);
  assert.match(english, /Refunded/);
  assert.match(english, /Download complete payment history/);
  assert.doesNotMatch(english, /CI-FLEX|Synthetic duplicate refund correction|pay in cash/);
  for (const [locale, title] of [[portal, /Payment receipt/], [origin + "/de/buchung-verwalten/", /Zahlungsbeleg/]]) {
    const receiptUrl = locale + "?pdf=receipt&transaction=" + refundRow.event_id;
    const receipt = await customer.request.get(receiptUrl);
    assert.equal(receipt.status(), 200);
    assert.match(receipt.headers()["cache-control"], /no-store/);
    const language = locale.includes("/de/") ? "de" : "en";
    assert.equal(receipt.headers()["content-disposition"],
      `attachment; filename="visit-hurghada-receipt-transaction-${refundRow.event_id}-${language}.pdf"`);
    const content = execFileSync("pdftotext", ["-", "-"], { input: await receipt.body(), encoding: "utf8" });
    assert.match(content, title);
    assert.match(content, /Selected transaction|Ausgewählte Transaktion/);
    assert.match(content, /Recorded \(Egypt time\)|Erfasst \(Ägypten\)/);
    assert.ok(content.includes("#" + refundRow.event_id));
    assert.equal([...content.matchAll(/(?:Payment|Refund|Correction|Zahlung|Erstattung|Korrektur) #\d+/g)].length, 1);
    assert.match(content, /Corrected|Korrigiert/);
    assert.doesNotMatch(content, /CI-FLEX|Synthetic duplicate refund correction/);
    assert.ok(content.includes(fixed));
  }
  assert.equal((await customer.request.get(portal + "?pdf=invoice-specimen")).status(), 404);
  assert.equal((await customer.request.get(portal + "?pdf=receipt&transaction=999999")).status(), 404);
  assert.equal((await customer.request.get(portal + "?pdf=receipt&transaction=")).status(), 404);
  assert.equal((await customer.request.get(portal + "?pdf=receipt&transaction=" + refundRow.event_id + "&transaction=" + refundRow.event_id)).status(), 404);
  const cumulative = await customer.request.get(portal + "?pdf=receipt");
  assert.equal(cumulative.status(), 200);
  assert.equal(cumulative.headers()["content-disposition"], 'attachment; filename="visit-hurghada-receipt-en.pdf"');
  assert.match(execFileSync("pdftotext", ["-", "-"], { input: await cumulative.body(), encoding: "utf8" }), /Payment receipt - history/);
  await customer.close();
  console.log("Flexible manual payments passed: approved policy precedence and snapshot, deposit deadlines, concurrent payments, refunds, corrections, localized portal and receipts.");
}
