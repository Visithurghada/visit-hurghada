import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";

const host = "127.0.0.1";
const probe = createServer().listen(0, host);
await once(probe, "listening");
const { port } = probe.address();
await new Promise((resolve, reject) => probe.close(error => error ? reject(error) : resolve()));
const origin = `http://${host}:${port}`;
const server = spawn(process.execPath, ["dist/server/entry.mjs"], {
  env: { ...process.env, HOST: host, PORT: String(port), BOOKING_SITE_ORIGIN: origin,
    BOOKING_ADMIN_ENABLED: "0", BOOKING_CUSTOMER_PORTAL_ENABLED: "0", BOOKING_PRIVATE_LIVEABOARD_ENABLED: "0",
    BOOKING_SYNTHETIC_PAYMENTS_ENABLED: "0" },
  stdio: "inherit"
});
const closed = once(server, "close");

try {
  let home;
  for (let attempt = 0; attempt < 50; attempt++) {
    if (server.exitCode !== null) throw new Error("Booking server exited before starting");
    try {
      home = await fetch(origin, { signal: AbortSignal.timeout(1000) });
      break;
    } catch {
      await delay(100);
    }
  }
  assert.equal(home?.status, 200);
  assert.match(await home.text(), /Visit Hurghada/);
  assert.equal((await fetch(origin + "/dev/transfers-en/")).status, 404);
  const protectedRoutes = [
    "/admin/bookings/", "/admin/products/", "/admin/pricing/", "/admin/availability/",
    "/admin/catalog-releases/", "/admin/suppliers/", "/admin/commercial/", "/admin/liveaboard/",
    "/en/manage-booking/", "/de/buchung-verwalten/"
  ];
  for (const pathname of protectedRoutes) {
    for (const method of ["GET", "HEAD"]) {
      assert.equal((await fetch(origin + pathname, { method, redirect: "manual" })).status, 404,
        `${method} ${pathname} stays unavailable in the production build`);
    }
  }
  for (const pathname of ["/admin/liveaboard/", "/en/manage-booking/", "/de/buchung-verwalten/", "/api/synthetic-payment-events"]) {
    const isApi = pathname.startsWith("/api/");
    const response = await fetch(origin + pathname, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": isApi ? "application/json" : "application/x-www-form-urlencoded" },
      body: isApi ? "{}" : "action=login",
      redirect: "manual"
    });
    // Astro may deny a form at ingress before the route reaches its own disabled-state check.
    assert.ok(response.status === 403 || response.status === 404,
      `POST ${pathname} must be forbidden or unavailable in production (received ${response.status})`);
  }

  for (const pathname of ["/en/checkout/", "/de/checkout/"]) {
    const checkout = await fetch(origin + pathname);
    assert.equal(checkout.status, 200);
    assert.match(await checkout.text(), /data-submission-enabled="false"/);
  }

  const submission = await fetch(origin + "/api/booking-requests", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: "{}"
  });
  assert.equal(submission.status, 503);
  assert.deepEqual(await submission.json(), { status: "unavailable" });
  console.log("Booking server serves public pages and blocks unapproved submissions.");
} finally {
  server.kill();
  await closed;
}
