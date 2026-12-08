import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { checkoutDependencies } from "../src/lib/checkout-dependencies.ts";
import { createEligibleCheckoutSelection } from "../src/lib/booking-checkout-eligibility.ts";
import { CHECKOUT_STORAGE_KEY } from "../src/lib/checkout-selection.ts";

const origin = "https://localhost:4321";
const credentials = Object.fromEntries((await readFile(new URL("../../.staging.env", import.meta.url), "utf8"))
  .trim().split("\n").map(line => line.split("=")));
for (const name of ["STAGING_ADMIN_PASSWORD", "STAGING_ACCESS_PASSWORD"]) {
  assert.match(credentials[name] ?? "", /^[a-f0-9]{48}$/);
}

const root = fileURLToPath(new URL("../.staging-review/", import.meta.url));
await mkdir(root, { recursive: true, mode: 0o700 });
const output = await mkdtemp(join(root, "review-"));
const pages = [
  ["home-en", "/en/"], ["home-de", "/de/"],
  ...["activities", "tours", "diving"].flatMap(category => ["en", "de"].map(language =>
    [`${category}-${language}`, `/dev/content/${language}/category-${category}/`])),
  ["hotels-en", "/dev/content/en/category-hotels/"], ["hotels-de", "/dev/content/de/category-hotels/"],
  ["liveaboards-en", "/dev/experiences/preview/en/red-sea-liveaboard/"],
  ["liveaboards-de", "/dev/experiences/preview/de/rotes-meer-tauchsafari/"],
  ["experience-en", "/dev/experiences/preview/en/luxor-day-trip/"],
  ["experience-de", "/dev/experiences/preview/de/luxor-tagesausflug/"],
  ["transfers-en", "/dev/transfers-en/"], ["transfers-de", "/dev/transfers-de/"],
  ["checkout-en", "/en/checkout/"], ["checkout-de", "/de/checkout/"],
  ["confirmation-en", "/en/manage-booking/#booking-confirmation"],
  ["confirmation-de", "/de/buchung-verwalten/#booking-confirmation"],
  ["portal-en", "/en/manage-booking/"], ["portal-de", "/de/buchung-verwalten/"],
  ["bookings", "/admin/bookings/"], ["products", "/admin/products/"],
  ["pricing", "/admin/pricing/"], ["availability", "/admin/availability/"],
  ["suppliers", "/admin/suppliers/"], ["catalog-releases", "/admin/catalog-releases/"]
];
const viewports = [
  ["mobile", 390, 844], ["tablet", 768, 1024], ["desktop", 1440, 1000]
];
const entries = ["# Visit Hurghada private visual review", "", "Synthetic staging only. Owner approval is recorded separately.", "",
  "Navigation appears in the homepage captures. The administration interface currently uses English.", "",
  "| Page | Language | Viewport | Screenshot | Broken images | Horizontal overflow | DOM interactive |", "| --- | --- | --- | --- | --- | --- | --- |"];
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    httpCredentials: { username: "preview", password: credentials.STAGING_ACCESS_PASSWORD, origin }
  });
  const page = await context.newPage();
  const date = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const experienceSelection = createEligibleCheckoutSelection(checkoutDependencies.tours["3072"], checkoutDependencies.policies, {
    tourId: "3072", mode: "private", date, departure: "05:00",
    participants: { adults: 2, children: 0, infants: 0 }, currency: "EUR"
  });
  assert.ok(experienceSelection, "Synthetic experience selection must match the booking catalog");
  await page.goto(origin + "/admin/bookings/");
  await page.getByLabel("Operator ID").fill("owner");
  await page.getByLabel("Password", { exact: true }).fill(credentials.STAGING_ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("heading", { name: "Bookings" }).waitFor();
  const firstBooking = page.locator(".bookings a").first();
  const reference = await firstBooking.textContent();
  await firstBooking.click();
  await page.getByText("Synthetic Guest", { exact: true }).waitFor();
  if (await page.getByRole("button", { name: "Approve", exact: true }).count()) {
    await page.getByRole("checkbox", { name: /verified the vehicle/ }).check();
    await page.getByRole("button", { name: "Approve", exact: true }).click();
  }
  const paymentDeadline = page.getByLabel("Payment deadline (UTC)");
  if (await paymentDeadline.count()) {
    await paymentDeadline.fill(new Date(Date.now() + 86400000).toISOString().slice(0, 16));
    await page.getByRole("button", { name: "Create synthetic payment request" }).click();
  }
  const bookingDetail = page.url();
  await page.getByRole("button", { name: "Issue one-time code" }).click();
  const code = await page.locator("#customer-access-code").textContent();
  await page.goto(origin + "/en/manage-booking/");
  await page.getByLabel("Booking reference").fill(reference);
  await page.getByLabel("Access code").fill(code);
  await page.getByRole("button", { name: "Open booking" }).click();
  await page.getByRole("heading", { name: "Confirmation" }).waitFor();
  const portalRoutes = [["en", "/en/manage-booking/"], ["de", "/de/buchung-verwalten/"]];
  const documents = [];
  async function saveDocuments(kinds) {
    for (const [language, route] of portalRoutes) for (const kind of kinds) {
      const pdf = await context.request.get(`${origin}${route}?pdf=${kind}`);
      if (kind === "payment-request" && pdf.status() === 404) continue;
      assert.equal(pdf.status(), 200);
      const data = await pdf.body();
      assert.equal(data.subarray(0, 4).toString(), "%PDF");
      const file = `${kind}-${language}.pdf`;
      await writeFile(join(output, file), data, { mode: 0o600 });
      documents.push(`- [${kind} (${language})](${file})`);
    }
  }
  await saveDocuments(["confirmation", "voucher", "payment-request"]);
  await page.goto(bookingDetail);
  const simulate = page.getByRole("button", { name: "Simulate successful payment" });
  if (await simulate.count()) {
    await simulate.click();
    await saveDocuments(["receipt"]);
  }

  for (const [view, width, height] of viewports) {
    await page.setViewportSize({ width, height });
    for (const [id, route] of pages) {
      if (id.startsWith("checkout-")) await page.evaluate(([key, selection]) => {
        sessionStorage.setItem(key, JSON.stringify(selection));
      }, [CHECKOUT_STORAGE_KEY, experienceSelection]);
      const response = await page.goto(origin + route);
      assert.equal(response.status(), 200, route);
      assert.equal(new URL(page.url()).origin, origin);
      await page.locator("main, [role=main]").first().waitFor();
      if (id.startsWith("checkout-")) await page.locator("#checkout-summary .checkout-summary-total").waitFor();
      if (id.startsWith("transfers-")) {
        for (const [name, value] of Object.entries({ from: "airport", to: "hurghada", trip: "one-way", vehicle: "sedan",
          passengers: "2", suitcases: "1", currency: "EUR" })) await page.locator(`select[name="${name}"]`).selectOption(value);
        for (const [name, value] of Object.entries({ "outbound-date": date + "T13:00", "outbound-pickup": "Airport terminal",
          "outbound-dropoff": "Example Hotel", "outbound-flight": "EX123" })) await page.locator(`input[name="${name}"]`).fill(value);
        await page.locator("[data-transfer-checkout] button[type=submit]").click();
        await page.locator("[data-summary]").getByText(/EUR|€/, { exact: false }).first().waitFor();
      }
      const language = await page.locator("html").getAttribute("lang");
      const screenshot = `${view}-${id}.png`;
      const metrics = await page.evaluate(async () => {
        const images = Array.from(document.images).filter(img => img.hasAttribute("src") || img.hasAttribute("srcset"));
        await Promise.all(images.map(img => {
          img.loading = "eager";
          return img.decode().catch(() => undefined);
        }));
        const navigation = performance.getEntriesByType("navigation")[0];
        return { broken: images.filter(img => !img.naturalWidth).length,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          interactive: Math.round(navigation.domInteractive) };
      });
      if (id.startsWith("experience-") && view === "mobile") {
        await page.locator("[data-gallery-index]").first().click();
        await page.locator("dialog[open] [data-gallery-active]").evaluate(img => img.decode());
        await page.keyboard.press("Escape");
        await page.locator("dialog[open]").waitFor({ state: "hidden" });
      }
      await page.screenshot({ path: join(output, screenshot), fullPage: !id.startsWith("confirmation-"), animations: "disabled" });
      entries.push(`| \`${route}\` | ${language} | ${view} ${width} × ${height} | [${id}](${screenshot}) | ${metrics.broken} | ${metrics.overflow}px | ${metrics.interactive}ms |`);
    }
  }
  entries.push("", "## Sample booking documents", "", ...documents);
  await writeFile(join(output, "index.md"), entries.join("\n") + "\n", { mode: 0o600 });
  console.log(`Captured ${viewports.length * pages.length} protected screenshots in ${output}`);
} finally {
  await browser.close();
}
