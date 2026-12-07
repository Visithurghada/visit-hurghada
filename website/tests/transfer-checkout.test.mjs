import assert from "node:assert/strict";
import test from "node:test";
import { dev } from "astro";
import { chromium } from "playwright";

test("localized transfer checkout reviews itineraries and blocks unpriced add-ons", { timeout: 60000 }, async t => {
  const server = await dev({ server: { host: "127.0.0.1", port: 0 } });
  t.after(() => server.stop());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const url = `http://127.0.0.1:${server.address.port}`;
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  const errors = [];
  const submissions = [];
  page.on("request", request => {
    if (new URL(request.url()).pathname === "/api/booking-requests") submissions.push(request.url());
  });
  page.on("pageerror", error => errors.push(error.message));

  for (const language of ["en", "de"]) {
    const response = await page.goto(`${url}/dev/transfers-${language}/`);
    assert.equal(response.status(), 200);
    assert.equal(await page.locator("html").getAttribute("lang"), language);
    assert.match(await page.locator('meta[name="robots"]').getAttribute("content"), /noindex/);
    const review = page.locator('button[type="submit"]');
    await review.click({ trial: true });
    for (const name of ["from", "to", "trip", "vehicle", "passengers", "suitcases", "currency"]) {
      assert.equal(await page.locator(`[name="${name}"]`).inputValue(), "");
    }
    await review.click();
    assert.equal(await page.locator("[data-summary]").textContent(), "");
    assert.equal(await page.locator('[name="to"]').isEnabled(), false);
    await page.selectOption('[name="from"]', "airport");
    assert.equal(await page.locator('[name="to"]').inputValue(), "");
    assert.equal(await page.locator('[name="to"] option[value="luxor"]').isEnabled(), false);
    await page.selectOption('[name="to"]', "hurghada");
    await page.selectOption('[name="trip"]', "round-trip");
    assert.equal(await page.locator('[name="returning-flight"]').isVisible(), true);
    await page.selectOption('[name="vehicle"]', "minivan");
    await page.selectOption('[name="passengers"]', "8");
    await page.selectOption('[name="suitcases"]', "8");
    await page.selectOption('[name="vehicle"]', "sedan");
    for (const name of ["passengers", "suitcases"]) {
      assert.equal(await page.locator(`[name="${name}"]`).inputValue(), "");
      assert.equal(await page.locator(`[name="${name}"] option[value="8"]`).isEnabled(), false);
    }
    await page.selectOption('[name="vehicle"]', "minivan");
    await page.selectOption('[name="passengers"]', "1");
    await page.selectOption('[name="suitcases"]', "0");
    await page.selectOption('[name="currency"]', "EUR");

    const year = new Date().getUTCFullYear() + 1;
    for (const [leg, day] of [["outbound", "01"], ["returning", "02"]]) {
      await page.fill(`[name="${leg}-date"]`, `${year}-06-${day}T13:00`);
      await page.fill(`[name="${leg}-pickup"]`, "Pickup A");
      await page.fill(`[name="${leg}-dropoff"]`, "Drop-off B");
      await page.fill(`[name="${leg}-flight"]`, "EX123");
    }

    const guest = page.locator("[data-transfer-contact-preview]");
    assert.equal(await guest.isVisible(), false);
    await review.click();
    assert.equal(await guest.isVisible(), true);
    for (const [field, value] of Object.entries({
      "first-name": "Test", "last-name": "Guest", email: "fixture@example.test", phone: "+49 170 1234567"
    })) {
      assert.equal(await guest.locator(`#customer-${field}`).getAttribute("required"), "");
      await guest.locator(`#customer-${field}`).fill(value);
    }
    assert.equal(await guest.locator("form, button").count(), 0);
    const summary = page.locator("[data-summary]");
    assert.match(await summary.textContent(), /EX123/);
    assert.match(await summary.textContent(), language === "en" ? /€30\.00/ : /30,00\s*€/);
    const lastThursday = 31 - (new Date(Date.UTC(year, 9, 31)).getUTCDay() + 3) % 7;
    await page.fill('[name="returning-date"]', `${year}-10-${lastThursday}T23:30`);
    await review.click();
    assert.match(await summary.textContent(), language === "en" ? /daylight saving change/ : /Zeitumstellung/);
    assert.equal(await guest.isVisible(), false);
    await page.fill('[name="returning-date"]', `${year}-06-02T13:00`);
    await review.click();
    assert.equal(await guest.isVisible(), true);
    assert.match(await summary.textContent(), language === "en" ? /€30\.00/ : /30,00\s*€/);
    assert.equal(await summary.locator("a, button").count(), 0);

    await page.selectOption('[name="from"]', "hurghada");
    assert.equal(await page.locator('[name="to"]').inputValue(), "");
    await page.selectOption('[name="to"]', "el-gouna");
    assert.equal(await guest.isVisible(), false);
    await review.click();
    assert.match(await summary.textContent(), language === "en" ? /€50\.00/ : /50,00\s*€/);
    assert.equal(await summary.locator("a, button").count(), 0);

    await page.selectOption('[name="from"]', "hurghada");
    await page.selectOption('[name="to"]', "luxor");
    assert.equal(await page.locator('[name="outbound-flight"]').isVisible(), false);
    assert.equal(await page.locator('[name="extras"][value="guide"]').isEnabled(), true);
    await page.selectOption('[name="trip"]', "one-way");
    assert.equal(await page.locator('[name="returning-date"]').isVisible(), false);
    assert.equal(await summary.textContent(), "");
    await page.check('[name="extras"][value="guide"]');
    await review.click();
    assert.match(await summary.textContent(), language === "en" ? /approved price is missing for a selected extra/ : /gewählte Zusatzleistung/);
    assert.equal(await summary.locator("a, button").count(), 0);
    assert.equal(await page.locator("[data-transfer-checkout]").evaluate(el => el.scrollWidth <= el.clientWidth), true);
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(submissions, []);
});
