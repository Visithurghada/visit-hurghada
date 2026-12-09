import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { readdir, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";

test("private staging gates pages, fingerprinted assets and booking requests", async () => {
  await promisify(execFile)("npm", ["run", "build:booking-staging"]);
  const build = ".vh-booking-staging";
  const assets = await readdir(build + "/client/_astro");
  const css = assets.find(name => name.endsWith(".css"));
  const script = assets.find(name => name.endsWith(".js"));
  const images = await readdir(build + "/client/images", { recursive: true, withFileTypes: true });
  const image = images.find(file => file.isFile() && file.name.endsWith(".webp"));
  assert.ok(css && script && image);
  await writeFile(build + "/client/staging-test.woff2", "synthetic font response");
  const imagePath = image.parentPath.slice((build + "/client").length) + "/" + image.name;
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
  for (const entry of ["booking-staging.cjs", build + "/booking-staging.cjs"]) {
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
      const paths = ["/", "/en/checkout/", "/de/", `/_astro/${css}`, `/_astro/${script}`,
        imagePath, "/staging-test.woff2", "/favicon.svg", "/favicon.ico", "/robots.txt", "/sitemap.xml"];
      const assertPrivate = (result, path) => {
        assert.equal(result.headers.get("cache-control"), "private, no-store", path);
        assert.equal(result.headers.get("x-robots-tag"), "noindex, nofollow", path);
        assert.match(result.headers.get("vary"), /(?:^|,\s*)Authorization(?:,|$)/i, path);
      };
      for (const [path, method, authenticatedStatus] of [
        ...paths.flatMap(path => ["GET", "HEAD"].map(method => [path, method, 200])),
        ["/api/booking-requests", "POST", 503]
      ]) {
        const headers = { origin, "content-type": "application/json" };
        const options = { method, headers, ...(method === "POST" ? { body: "{}" } : {}) };
        const denied = await fetch(origin + path, options);
        assert.equal(denied.status, 401, path);
        assert.equal(await denied.text(), "", path);
        const allowed = await fetch(origin + path, { ...options, headers: { ...headers, authorization } });
        assert.equal(allowed.status, authenticatedStatus, path);
        assertPrivate(denied, path);
        assertPrivate(allowed, path);
        if (path.startsWith("/robots.txt") && method === "GET") {
          assert.equal(await allowed.text(), "User-agent: *\nDisallow: /\n");
        } else if (method === "HEAD") {
          assert.equal(await allowed.text(), "", path);
        } else await allowed.arrayBuffer();
        if (method === "POST") continue;

        // A warmed response or a conditional request must never skip the authorization gate.
        const afterAuthenticated = await fetch(origin + path, {
          method, headers: { "if-none-match": allowed.headers.get("etag") ?? "*" }
        });
        assert.equal(afterAuthenticated.status, 401, `${method} ${path} after authenticated request`);
        assertPrivate(afterAuthenticated, path);
        assert.equal(await afterAuthenticated.text(), "", path);

        const withQuery = await fetch(`${origin}${path}?review=1`, { method, headers: { range: "bytes=0-9" } });
        assert.equal(withQuery.status, 401, `${method} ${path} with query and range`);
        assertPrivate(withQuery, path);
        assert.equal(await withQuery.text(), "", path);
      }

    } finally {
      server.kill();
      await closed;
    }
  }
});
