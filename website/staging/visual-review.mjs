import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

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
  ["activities-en", "/dev/content/en/category-activities/"],
  ["tours-de", "/dev/content/de/category-tours/"],
  ["diving-en", "/dev/content/en/category-diving/"],
  ["experience-en", "/dev/experiences/preview/en/luxor-day-trip/"],
  ["experience-de", "/dev/experiences/preview/de/luxor-tagesausflug/"],
  ["transfers-en", "/dev/transfers-en/"], ["transfers-de", "/dev/transfers-de/"],
  ["checkout-en", "/en/checkout/"], ["checkout-de", "/de/checkout/"],
  ["bookings", "/admin/bookings/"], ["products", "/admin/products/"],
  ["pricing", "/admin/pricing/"], ["availability", "/admin/availability/"],
  ["suppliers", "/admin/suppliers/"], ["catalog-releases", "/admin/catalog-releases/"]
];
const viewports = [
  ["mobile", 390, 844], ["tablet", 768, 1024], ["desktop", 1440, 1000]
];
const entries = ["# Visit Hurghada private visual review", "", "Synthetic staging only. Owner approval is recorded separately.", "",
  "| Page | Language | Viewport | Screenshot |", "| --- | --- | --- | --- |"];
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    httpCredentials: { username: "preview", password: credentials.STAGING_ACCESS_PASSWORD, origin }
  });
  const page = await context.newPage();
  await page.goto(origin + "/admin/bookings/");
  await page.getByLabel("Operator ID").fill("owner");
  await page.getByLabel("Password", { exact: true }).fill(credentials.STAGING_ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("heading", { name: "Bookings" }).waitFor();

  for (const [view, width, height] of viewports) {
    await page.setViewportSize({ width, height });
    for (const [id, route] of pages) {
      const response = await page.goto(origin + route);
      assert.equal(response.status(), 200, route);
      assert.equal(new URL(page.url()).origin, origin);
      await page.locator("main, [role=main]").first().waitFor();
      const language = await page.locator("html").getAttribute("lang");
      const screenshot = `${view}-${id}.png`;
      await page.screenshot({ path: join(output, screenshot), fullPage: true, animations: "disabled" });
      entries.push(`| \`${route}\` | ${language} | ${view} ${width} × ${height} | [${id}](${screenshot}) |`);
    }
  }
  await writeFile(join(output, "index.md"), entries.join("\n") + "\n", { mode: 0o600 });
  console.log(`Captured ${viewports.length * pages.length} protected screenshots in ${output}`);
} finally {
  await browser.close();
}
