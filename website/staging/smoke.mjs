import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { chromium, request } from "playwright";
import { rehearseBookingLifecycle } from "./booking-lifecycle.mjs";

const origin = "https://localhost:4321";
const credentials = Object.fromEntries((await readFile(new URL("../../.staging.env", import.meta.url), "utf8"))
  .trim().split("\n").map(line => line.split("=")));
const assertPrivateHeaders = response => {
  assert.match(response.headers()["cache-control"] ?? "", /(?:^|,\s*)no-store(?:,|$)/i);
  assert.match(response.headers().vary ?? "", /(?:^|,\s*)(?:Authorization|\*)(?:,|$)/i);
  assert.equal(response.headers()["x-robots-tag"], "noindex, nofollow");
};
const unauthenticated = await request.newContext({ ignoreHTTPSErrors: true });
try {
  for (const route of ["/en/", "/dev/content/en/index/", "/admin/bookings/", "/admin/commercial/", "/admin/liveaboard/", "/_staging/booking-rehearsal"]) {
    for (const method of ["GET", "HEAD"]) {
      const response = await unauthenticated.fetch(origin + route, { method, maxRedirects: 0 });
      assert.equal(response.status(), 401, method + " " + route);
      assert.equal(response.headers()["x-visit-hurghada-revision"], undefined);
      assertPrivateHeaders(response);
    }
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
  const warmed = new Set(["/en/", "/admin/bookings/", "/en/manage-booking/?pdf=receipt"]);
  const health = await context.request.get(origin + "/_staging/health");
  assert.equal(health.status(), 204);
  const revision = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  assert.equal(health.headers()["x-visit-hurghada-revision"], revision);
  console.log("Authenticated staging source revision " + revision);
  for (const route of ["/en/", "/de/", "/dev/content/en/index/", "/dev/content/de/index/",
    "/dev/content/en/category-activities/", "/dev/experiences/preview/de/luxor-tagesausflug/",
    "/en/transfers/", "/de/flughafentransfer/", "/dev/transfers-en/", "/dev/transfers-de/", "/en/checkout/", "/de/checkout/"]) {
    const response = await page.goto(origin + route);
    assert.equal(response.status(), 200, route);
    assert.equal(response.headers()["x-robots-tag"], "noindex, nofollow");
    if (route === "/en/" || route === "/de/") {
      await page.keyboard.press("Tab");
      const skip = page.getByRole("link", { name: route === "/en/" ? "Skip to content" : "Zum Inhalt springen" });
      assert.equal(await skip.evaluate(link => link === document.activeElement), true);
      await page.keyboard.press("Enter");
      assert.equal(await page.locator("main").evaluate(main => main === document.activeElement), true);
    }
    if (route.endsWith("/checkout/")) {
      assert.doesNotMatch(await page.locator(".booking-benefits").textContent(), /free cancellation|kostenlose stornierung/i);
    }
    const localAsset = await page.locator("img[src^='/']").first().getAttribute("src", { timeout: 500 }).catch(() => null);
    if (localAsset && !warmed.has(localAsset)) {
      const asset = await context.request.get(origin + localAsset);
      assert.equal(asset.status(), 200);
      assertPrivateHeaders(asset);
      warmed.add(localAsset);
    }
  }
  await page.goto(origin + "/admin/bookings/");
  await page.getByLabel("Operator ID").fill("owner");
  await page.getByLabel("Password", { exact: true }).fill(credentials.STAGING_ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("heading", { name: "Bookings" }).waitFor();
  const cookie = (await context.cookies()).find(value => value.name === "__Host-vh-booking-admin");
  assert.ok(cookie?.secure && cookie.httpOnly);
  for (const route of ["bookings", "products", "pricing", "availability", "suppliers", "catalog-releases", "liveaboard"]) {
    assert.equal((await page.goto(origin + "/admin/" + route + "/")).status(), 200, route);
  }
  await page.goto(origin + "/admin/bookings/");
  const pending = page.locator(".bookings li").filter({ hasText: "Pending approval" }).first().getByRole("link");
  const reference = await pending.textContent();
  await pending.click();
  await page.getByText("Synthetic Guest", { exact: true }).waitFor();
  await page.getByRole("checkbox", { name: /verified the vehicle/ }).check();
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await page.getByLabel("Payment deadline (UTC)").fill(new Date(Date.now() + 86400000).toISOString().slice(0, 16));
  await page.getByRole("button", { name: "Create synthetic payment request" }).click();
  await page.getByRole("button", { name: "Simulate successful payment" }).click();
  await page.getByRole("button", { name: "Issue one-time code" }).click();
  const code = await page.locator("#customer-access-code").textContent();

  const seconds = new Date().getUTCSeconds();
  if (seconds >= 54) await delay((61 - seconds) * 1000);
  const portal = await browser.newContext({
    ignoreHTTPSErrors: true,
    httpCredentials: { username: "preview", password: credentials.STAGING_ACCESS_PASSWORD, origin, send: "always" }
  });
  const portalRoutes = ["/en/manage-booking/", "/de/buchung-verwalten/"];
  const forwarding = { Forwarded: "for=192.0.2.1;host=untrusted.example.test;proto=http",
    "X-Forwarded-Host": "untrusted.example.test", "X-Forwarded-Proto": "http", "X-Forwarded-Port": "81",
    "X-Forwarded-For": "192.0.2.1" };
  const anonymousStaff = await browser.newContext({
    ignoreHTTPSErrors: true,
    httpCredentials: { username: "preview", password: credentials.STAGING_ACCESS_PASSWORD, origin, send: "always" }
  });
  const staffPage = await anonymousStaff.request.get(origin + "/admin/bookings/", { headers: forwarding, maxRedirects: 0 });
  assert.equal(staffPage.status(), 200);
  assert.match(await staffPage.text(), /Operator sign-in/);
  assertPrivateHeaders(staffPage);
  for (const route of portalRoutes) {
    const response = await anonymousStaff.request.get(origin + route + "?pdf=receipt", { headers: forwarding, maxRedirects: 0 });
    assert.equal(response.status(), 404);
    assertPrivateHeaders(response);
  }
  await anonymousStaff.close();
  const login = await portal.request.post(origin + "/en/manage-booking/", {
    headers: { ...forwarding, Origin: origin }, form: { action: "login", reference, code }, maxRedirects: 0
  });
  assert.equal(login.status(), 303);
  const anonymousPortal = await browser.newContext({
    ignoreHTTPSErrors: true,
    httpCredentials: { username: "preview", password: credentials.STAGING_ACCESS_PASSWORD, origin, send: "always" }
  });
  await rehearseBookingLifecycle({ origin, page, browser, previewOptions: {
    ignoreHTTPSErrors: true,
    httpCredentials: { username: "preview", password: credentials.STAGING_ACCESS_PASSWORD, origin, send: "always" }
  } });
  const probeSeconds = new Date().getUTCSeconds();
  if (probeSeconds >= 54) await delay((61 - probeSeconds) * 1000);
  const attempts = await Promise.all(Array.from({ length: 10 }, (_, index) => {
    const address = `192.0.2.${index + 1}`;
    return anonymousPortal.request.post(origin + "/en/manage-booking/", {
      headers: { Origin: origin, Forwarded: `for=${address}`, "X-Forwarded-For": address, "X-Real-IP": address },
      form: { action: "login", reference: "", code: "" }
    });
  }));
  const statuses = attempts.map(response => response.status());
  assert.ok(statuses.every(status => status === 401 || status === 429));
  assert.ok(statuses.filter(status => status === 429).length >= 2);
  await anonymousPortal.close();
  for (const route of ["/en/manage-booking/?pdf=receipt", "/de/buchung-verwalten/?pdf=confirmation"]) {
    const pdf = await portal.request.get(origin + route);
    assert.equal(pdf.status(), 200, route);
    assertPrivateHeaders(pdf);
    warmed.add(route);
    assert.equal((await pdf.body()).subarray(0, 4).toString(), "%PDF");
  }
  await portal.close();
  const clean = await request.newContext({ ignoreHTTPSErrors: true });
  try {
    for (const route of warmed) {
      for (const method of ["GET", "HEAD"]) {
        const response = await clean.fetch(origin + route, { method, headers: forwarding, maxRedirects: 0 });
        assert.equal(response.status(), 401, "Anonymous access to warmed " + route);
        assertPrivateHeaders(response);
      }
    }
  } finally { await clean.dispose(); }
  console.log("Private ingress rejected anonymous reads after authenticated cache warming and normalized forwarded host and scheme.");
  console.log("Private staging completed a synthetic transfer, payment and authenticated bilingual document downloads.");
  console.log("Private staging ignores client-supplied forwarding headers for login accounting.");
  console.log("Private loopback staging passed the access gate, bilingual routes, assets, session and admin modules.");
} finally {
  await browser.close();
}
