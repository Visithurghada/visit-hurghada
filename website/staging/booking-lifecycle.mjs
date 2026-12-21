import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { bookingFixture } from "./booking-fixtures.mjs";

export async function rehearseBookingLifecycle({ origin, page, browser, previewOptions }) {
  const checkout = origin + "/_staging/booking-rehearsal";
  for (const [kind, language] of [["activity", "en"], ["excursion", "de"], ["one-way", "en"], ["round-trip", "de"]]) {
    const de = language === "de";
    const submission = bookingFixture(kind, language);
    assert.ok(submission.reviewedPrice, kind);
    const key = randomUUID();
    const submit = (data, requestOrigin = origin) => page.request.post(checkout, {
      data, headers: { Origin: requestOrigin, "Idempotency-Key": key }
    });
    const stale = { ...submission, reviewedPrice: {
      ...submission.reviewedPrice, baseTotalMinor: submission.reviewedPrice.baseTotalMinor + 1
    } };
    assert.equal((await submit(submission, "https://other.example.test")).status(), 403);
    const rejected = await submit(stale);
    assert.equal(rejected.status(), 409, kind);
    assert.deepEqual(await rejected.json(), { status: "quote-changed" });
    const receipts = await Promise.all([submit(submission), submit(submission)]);
    for (const receipt of receipts) assert.equal(receipt.status(), 200, kind);
    const { reference, status } = await receipts[0].json();
    assert.equal(status, "pending-approval");
    const expectedReceipt = { reference, status, paymentDueNow: false };
    assert.deepEqual(await receipts[1].json(), expectedReceipt);
    assert.deepEqual(await (await submit(stale)).json(), expectedReceipt);

    const adminUrl = origin + "/admin/bookings/" + reference + "/";
    await page.goto(adminUrl);
    await page.getByText("Synthetic Guest", { exact: true }).waitFor();
    const csrf = await page.locator(".decision input[name=csrf]").inputValue();
    const adminPost = form => page.request.post(adminUrl, { headers: { Origin: origin }, form: { csrf, ...form }, maxRedirects: 0 });
    assert.equal((await adminPost({ action: "approve" })).status(), 422);
    await page.locator(".decision input[name=availability]").check();
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    assert.match(await page.locator("ol").textContent(), /Availability attested/);
    const confirmation = submission.product === "transfer"
      ? de ? /Privattransfer bestätigt/ : /Private transfer confirmed/
      : de ? /Erlebnis bestätigt/ : /Experience confirmed/;
    assert.equal(await page.locator(".message").getAttribute("lang"), language);
    assert.match(await page.locator(".message").textContent(), confirmation);

    const receiptButton = page.getByRole("button", { name: "Record rehearsal receipt" });
    await receiptButton.waitFor();
    const amount_eur = (submission.reviewedPrice.baseTotalMinor / 100).toFixed(2);
    const evidence = "fixture-" + randomUUID();
    const manual = { action: "record-manual-payment-rehearsal", received: "confirmed", amount_eur, evidence };
    assert.equal((await adminPost({ ...manual, amount_eur: "0.01" })).status(), 422);
    const duplicates = await Promise.all([adminPost(manual), adminPost(manual)]);
    assert.deepEqual(duplicates.map(response => response.status()), [303, 303]);
    assert.equal((await adminPost({ ...manual, evidence: evidence + "-other" })).status(), 409);
    await page.reload();
    assert.equal(await page.getByText(/Reconciled in rehearsal/).count(), 1);
    assert.match(await page.getByText(/Reconciled in rehearsal/).textContent(), new RegExp(evidence));

    await page.getByRole("button", { name: "Issue one-time code" }).click();
    const code = await page.locator("#customer-access-code").textContent();
    const portal = await browser.newContext(previewOptions);
    try {
      const languageRoute = de ? "/de/buchung-verwalten/" : "/en/manage-booking/";
      const customer = await portal.newPage();
      await customer.goto(origin + languageRoute);
      assert.equal((await portal.request.get(origin + languageRoute + "?pdf=invoice-specimen")).status(), 404);
      await customer.locator("input[name=reference]").fill(reference);
      await customer.locator("input[name=code]").fill(code);
      await customer.locator("button[value=login]").click();
      const session = (await portal.cookies()).find(cookie => cookie.name === "__Host-vh-customer-booking");
      assert.ok(session?.secure && session.httpOnly);
      const message = await customer.locator(".confirmation").textContent();
      assert.match(message, confirmation);
      assert.match(message, de ? /keine Zahlung fällig/ : /No payment is due/);
      assert.doesNotMatch(message, /pay in cash|in bar/);
      assert.equal((await portal.request.get(origin + languageRoute + "?pdf=payment-request")).status(), 404);
      for (const [route, title, decimal] of [
        ["/en/manage-booking/", /Invoice specimen/, "."],
        ["/de/buchung-verwalten/", /Musterrechnung/, ","]
      ]) {
        const response = await portal.request.get(origin + route + "?pdf=invoice-specimen");
        assert.equal(response.status(), 200);
        assert.equal(response.headers()["content-type"], "application/pdf");
        assert.equal(response.headers()["cache-control"], "private, no-store");
        assert.equal(response.headers()["x-robots-tag"], "noindex, nofollow");
        const pdf = execFileSync("pdftotext", ["-", "-"], { input: await response.body(), encoding: "utf8" });
        assert.match(pdf, title);
        assert.match(pdf, /PRIVATE SIMULATION/);
        assert.ok(pdf.includes(reference));
        assert.ok(pdf.includes(amount_eur.replace(".", decimal)));
        assert.ok(!pdf.includes(evidence), "Internal staff evidence must stay private");
        if (kind === "round-trip") assert.match(pdf, /19:00/);
      }
      assert.equal((await portal.request.get(origin + languageRoute + "?pdf=receipt")).status(), 200);
      await customer.locator("button[value=logout]").click();
      assert.equal((await portal.request.get(origin + languageRoute + "?pdf=invoice-specimen")).status(), 404);
    } finally {
      await portal.close();
    }
    console.log("Private booking lifecycle passed for " + kind + " (" + language + ").");
  }
}
