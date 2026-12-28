import test from "node:test";
import assert from "node:assert/strict";
import { bookingPdfEgyptInstant, bookingPdfFilename, bookingPdfLocalDate, bookingPdfModel, renderBookingPdf } from "../src/server/booking-pdfs.ts";
import { receiveBookingRequest } from "../src/server/booking-request-intake.ts";
import { bookingFixture, fixtureDependencies } from "../staging/booking-fixtures.mjs";

const reference = "b5207931-5ea9-4d11-807a-cca26f4bbe4a";
const now = new Date("2026-12-21T11:00:00Z");
async function booking(language, product = "one-way") {
  let request;
  const result = await receiveBookingRequest(fixtureDependencies, async (_, value) => {
    request = value;
    return { status: "created", reference };
  }, "synthetic-pdf-layout-fixture", bookingFixture(product, language, now), now);
  assert.equal(result.status, "pending-approval");
  return request;
}
const entries = [
  { event_id: 5, kind: "payment", delta_minor: 500, recorded_at: now, evidence_ref: "PRIVATE-INTERNAL-EVIDENCE" },
  { event_id: 6, kind: "payment", delta_minor: 700, recorded_at: now },
  { event_id: 7, kind: "refund", delta_minor: -200, recorded_at: now, related_event: 6, reason: "PRIVATE-INTERNAL-REASON" }
];
const payment = { rehearsal: true, entries, summary: {
  total_minor: 1200, deposit_minor: 500, net_minor: 1000, outstanding_minor: 200, payment_status: "partially-paid",
  deposit_due: now, balance_due: new Date("2026-12-28T11:00:00Z")
} };

test("localized travel wall times do not shift by server timezone", () => {
  assert.equal(bookingPdfLocalDate("2026-12-28T13:00", "en"), "28 Dec 2026 · 13:00");
  assert.equal(bookingPdfLocalDate("2026-12-28T13:00", "de"), "28.12.2026 · 13:00");
});

test("Payment instants use Egypt local time in winter, summer and across midnight", () => {
  for (const [iso, en, de] of [
    ["2026-12-28T11:00:00Z", "28 Dec 2026 · 13:00", "28.12.2026 · 13:00"],
    ["2027-07-14T11:00:00Z", "14 Jul 2027 · 14:00", "14.07.2027 · 14:00"],
    ["2027-07-14T21:15:00Z", "15 Jul 2027 · 00:15", "15.07.2027 · 00:15"]
  ]) {
    assert.equal(bookingPdfEgyptInstant(new Date(iso), "en"), en);
    assert.equal(bookingPdfEgyptInstant(new Date(iso), "de"), de);
  }
});

test("Receipt filenames distinguish individual transactions from complete payment history", () => {
  assert.equal(bookingPdfFilename("receipt", "en"), "visit-hurghada-receipt-en.pdf");
  assert.equal(bookingPdfFilename("receipt", "en", "7"), "visit-hurghada-receipt-transaction-7-en.pdf");
  assert.equal(bookingPdfFilename("receipt", "de", "5"), "visit-hurghada-receipt-transaction-5-de.pdf");
  assert.throws(() => bookingPdfFilename("receipt", "en", ""));
  assert.throws(() => bookingPdfFilename("receipt", "en", '7"'));
  assert.throws(() => bookingPdfFilename("voucher", "en", "7"));
});

test("bilingual payment summaries and table preserve payments and refunds; do not leak audit fields", async () => {
  for (const language of ["en", "de"]) {
    const request = await booking(language);
    const model = bookingPdfModel("receipt", language, reference, request, null, null, payment);
    const json = JSON.stringify(model);
    assert.ok(model.watermark === "PRIVATE SIMULATION");
    assert.equal(model.transactions.length, 3);
    assert.ok(model.rows.some(([label, amount]) => label === model.outstandingLabel && /2[.,]00/.test(amount)));
    assert.match(model.transactions[2][2], /-.*2[.,]00/);
    const balance = model.rows.find(([label]) => label === (language === "en" ? "Balance due (Egypt time)" : "Restbetrag fällig (Ägypten)"));
    assert.deepEqual(balance?.[1], language === "en" ? "28 Dec 2026 · 13:00" : "28.12.2026 · 13:00");
    assert.equal(model.transactions[2][1], language === "en" ? "21 Dec 2026 · 13:00" : "21.12.2026 · 13:00");
    assert.match(model.title, /history|Verlauf/);
    assert.doesNotMatch(json, /\(UTC\)/);
    assert.doesNotMatch(json, /PRIVATE-INTERNAL|2026-12-28T11:00:00/);
    assert.match(json, language === "en" ? /28 Dec 2026 · 13:00/ : /28\.12\.2026 · 13:00/);
    const selected = bookingPdfModel("receipt", language, reference, request, null, null, payment, "7");
    assert.equal(selected.transactions.length, 1);
    assert.match(selected.transactions[0][0], /#7/);
    assert.match(selected.title, /#7$/);
    assert.match(selected.transactionHeading, /Selected transaction|Ausgewählte Transaktion/);
    assert.match(selected.paymentHeading, /Current booking payment summary|Aktuelle Zahlungsübersicht/);
    assert.equal(bookingPdfModel("receipt", language, reference, request, null, null, payment, ""), null);
    assert.equal(bookingPdfModel("voucher", language, reference, request, null, null, payment, "7"), null);
    assert.equal(bookingPdfModel("receipt", language, reference, request, null, null, payment, "999"), null);
    assert.equal(bookingPdfModel("invoice-specimen", language, reference, request, null, null, payment), null);
    assert.equal(bookingPdfModel("payment-request", language, reference, request, null, null, payment), null);
    const pdf = await renderBookingPdf(model);
    assert.equal(pdf.subarray(0, 4).toString(), "%PDF");
    assert.equal([...pdf.toString("latin1").matchAll(/\/Type \/Page\b/g)].length, 1);
  }
});

test("round-trip and experience confirmation and voucher layouts remain renderable", async () => {
  for (const product of ["round-trip","activity","excursion"]) {
    for (const language of ["en", "de"]) {
      const request = await booking(language, product);
      for (const kind of ["confirmation","voucher"]) {
        const model = bookingPdfModel(kind, language, reference, request, null);
        assert.equal(model.transactions.length, 0);
        const pdf = await renderBookingPdf(model);
        assert.equal(pdf.subarray(0,4).toString(), "%PDF");
      }
    }
  }
});
