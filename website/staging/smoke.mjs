import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium, request } from "playwright";

const origin = "https://localhost:4321";
const credentials = Object.fromEntries((await readFile(new URL("../../.staging.env", import.meta.url), "utf8"))
  .trim().split("\n").map(line => line.split("=")));
const unauthenticated = await request.newContext({ ignoreHTTPSErrors: true });
try {
  for (const route of ["/en/", "/dev/content/en/index/", "/admin/bookings/"]) {
    assert.equal((await unauthenticated.get(origin + route)).status(), 401);
  }
} finally {
  await unauthenticated.dispose();
}

const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    httpCredentials: { username: "preview", password: credentials.STAGING_ACCESS_PASSWORD, origin }
  });
  const page = await context.newPage();
  assert.equal((await context.request.get(origin + "/_staging/health")).status(), 204);
  for (const route of ["/en/", "/de/", "/dev/content/en/index/", "/dev/content/de/index/",
    "/dev/content/en/category-activities/", "/dev/experiences/preview/de/luxor-tagesausflug/",
    "/en/transfers/", "/de/flughafentransfer/", "/dev/transfers-en/", "/dev/transfers-de/", "/en/checkout/", "/de/checkout/"]) {
    const response = await page.goto(origin + route);
    assert.equal(response.status(), 200, route);
    assert.equal(response.headers()["x-robots-tag"], "noindex, nofollow");
    const localAsset = await page.locator("img[src^='/']").first().getAttribute("src", { timeout: 500 }).catch(() => null);
    if (localAsset) assert.equal((await context.request.get(origin + localAsset)).status(), 200);
  }
  await page.goto(origin + "/admin/bookings/");
  await page.getByLabel("Operator ID").fill("owner");
  await page.getByLabel("Password", { exact: true }).fill(credentials.STAGING_ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("heading", { name: "Bookings" }).waitFor();
  const cookie = (await context.cookies()).find(value => value.name === "__Host-vh-booking-admin");
  assert.ok(cookie?.secure && cookie.httpOnly);
  for (const route of ["bookings", "products", "pricing", "availability", "suppliers", "catalog-releases"]) {
    assert.equal((await page.goto(origin + "/admin/" + route + "/")).status(), 200, route);
  }
  console.log("Private loopback staging passed the access gate, bilingual routes, assets, session and admin modules.");
} finally {
  await browser.close();
}
