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
  env: { ...process.env, HOST: host, PORT: String(port), BOOKING_SITE_ORIGIN: origin, BOOKING_ADMIN_ENABLED: "0" },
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
  assert.equal((await fetch(origin + "/admin/bookings/")).status, 404);
  assert.equal((await fetch(origin + "/admin/products/")).status, 404);
  assert.equal((await fetch(origin + "/admin/pricing/")).status, 404);
  assert.equal((await fetch(origin + "/admin/availability/")).status, 404);
  assert.equal((await fetch(origin + "/admin/catalog-releases/")).status, 404);
  assert.equal((await fetch(origin + "/admin/suppliers/")).status, 404);
  assert.equal((await fetch(origin + "/en/manage-booking/")).status, 404);
  assert.equal((await fetch(origin + "/api/synthetic-payment-events", { method: "POST" })).status, 404);

  const checkout = await fetch(origin + "/en/checkout/");
  assert.equal(checkout.status, 200);
  assert.match(await checkout.text(), /data-submission-enabled="false"/);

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
