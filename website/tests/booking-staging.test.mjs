import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { readdir } from "node:fs/promises";
import { createServer } from "node:net";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";

test("private staging gates pages, fingerprinted assets and booking requests", async () => {
  await promisify(execFile)("npm", ["run", "build:booking-staging"]);
  const asset = (await readdir("dist/client/_astro")).find(name => name.endsWith(".css"));
  assert.ok(asset);
  const host = "127.0.0.1";
  const probe = createServer().listen(0, host);
  await once(probe, "listening");
  const { port } = probe.address();
  await new Promise(resolve => probe.close(resolve));
  const origin = `http://${host}:${port}`;
  const env = {
    ...process.env,
    HOST: host,
    PORT: String(port),
    BOOKING_SITE_ORIGIN: origin,
    BOOKING_STAGING_CHECK_DB: "",
    BOOKING_STAGING_CHECK_WRITE: "",
    BOOKING_STAGING_USER: "fixture",
    BOOKING_STAGING_PASSWORD: "fixture:password"
  };
  await assert.rejects(promisify(execFile)(process.execPath, ["booking-staging.cjs"], {
    env: { ...env, BOOKING_STAGING_PASSWORD: "" }
  }), /Set BOOKING_STAGING_USER/);

  const authorization = "Basic " + Buffer.from("fixture:fixture:password").toString("base64");
  for (const entry of ["booking-staging.cjs", "dist/booking-staging.cjs"]) {
    await assert.rejects(promisify(execFile)(process.execPath, [entry], {
      env: { ...env, BOOKING_STAGING_CHECK_WRITE: "1", BOOKING_DB_NAME: "" }
    }), /Booking database configuration is incomplete/);
    const server = spawn(process.execPath, [entry], { env, stdio: "inherit" });
    const closed = once(server, "close");
    try {
      let home;
      for (let attempt = 0; attempt < 50; attempt++) {
        if (server.exitCode !== null) throw new Error(`${entry} exited before listening`);
        try {
          home = await fetch(origin, { signal: AbortSignal.timeout(1000) });
          break;
        } catch {
          await delay(100);
        }
      }
      assert.equal(home?.status, 401);
      assert.match(home.headers.get("www-authenticate"), /^Basic /);
      assert.equal((await fetch(origin, { headers: { authorization: "Basic invalid" } })).status, 401);
      for (const [path, method, authenticatedStatus] of [
        ["/", "GET", 200],
        ["/en/checkout/", "HEAD", 200],
        [`/_astro/${asset}`, "GET", 200],
        ["/api/booking-requests", "POST", 503]
      ]) {
        const headers = { origin, "content-type": "application/json" };
        const options = { method, headers, ...(method === "POST" ? { body: "{}" } : {}) };
        const denied = await fetch(origin + path, options);
        assert.equal(denied.status, 401, path);
        const allowed = await fetch(origin + path, { ...options, headers: { ...headers, authorization } });
        assert.equal(allowed.status, authenticatedStatus, path);
        assert.equal(allowed.headers.get("cache-control"), "private, no-store", path);
        assert.equal(allowed.headers.get("x-robots-tag"), "noindex, nofollow", path);
        await allowed.arrayBuffer();
      }
    } finally {
      server.kill();
      await closed;
    }
  }
});
