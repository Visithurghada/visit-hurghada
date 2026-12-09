"use strict";

const { join } = require("node:path");
const { pathToFileURL } = require("node:url");

const { existsSync } = require("node:fs");
const packed = existsSync(join(__dirname, "server", "entry.mjs"));
const astroEntry = join(__dirname, packed ? "" : ".vh-booking-staging", "server", "entry.mjs");

async function verifySmtp() {
  const smtpModule = join(__dirname, packed ? "staging" : "src/server", "booking-smtp.mjs");
  const { createBookingSmtpTransport } = await import(pathToFileURL(smtpModule).href);
  const transport = createBookingSmtpTransport();
  try {
    await transport.verify();
    console.log("Staging booking SMTP connection and login verified.");
  } finally {
    transport.close();
  }
}

async function start() {
  const { createHash, timingSafeEqual } = require("node:crypto");
  const { createServer } = require("node:http");
  const username = process.env.BOOKING_STAGING_USER;
  const password = process.env.BOOKING_STAGING_PASSWORD;

  if (!username || username.includes(":") || !password) {
    throw new Error("Set BOOKING_STAGING_USER (without a colon) and BOOKING_STAGING_PASSWORD.");
  }

  const hash = value => createHash("sha256").update(value).digest();
  const expected = hash(Buffer.from(`${username}:${password}`).toString("base64"));

  const checkWrite = process.env.BOOKING_STAGING_CHECK_WRITE === "1";
  if (process.env.BOOKING_STAGING_CHECK_DB === "1" || checkWrite) {
    const moduleDirectory = join(__dirname, packed ? "staging" : "src/server");
    const databaseModule = join(moduleDirectory, "booking-database.ts");
    const { connectBookingDatabase } = await import(pathToFileURL(databaseModule).href);
    const pool = connectBookingDatabase();
    try {
      await pool.query(
        "SELECT request_key, reference, intent_hash, received_at, payload, notification_sent_at FROM booking_requests LIMIT 0"
      );
      if (checkWrite) {
        const { checkStagingBookingWrite } = await import(
          pathToFileURL(join(moduleDirectory, "check-staging-booking-write.mjs")).href
        );
        await checkStagingBookingWrite(pool);
        console.log("Staging booking storage insert, replay and rollback verified.");
      }
    } catch (error) {
      throw new Error(`Staging booking database check failed (${error.code ?? "unknown error"}).`);
    } finally {
      await pool.end();
    }
    console.log("Staging booking database connection and schema verified.");
  }

  process.env.ASTRO_NODE_AUTOSTART = "disabled";
  const { handler } = await import(pathToFileURL(astroEntry).href);

  const protectedHeaders = {
    "cache-control": "private, no-store",
    "x-robots-tag": "noindex, nofollow",
    vary: "Authorization"
  };
  const sharedCacheHeaders = new Set(["cdn-cache-control", "surrogate-control", "cache-tag", "surrogate-key"]);
  const protectedNames = new Set([...Object.keys(protectedHeaders), ...sharedCacheHeaders]);
  const server = createServer((request, response) => {
    const writeHead = response.writeHead;
    response.writeHead = function (code, message, headers) {
      // Apply the staging policy at header commit, including headers supplied directly to writeHead.
      const explicit = typeof message === "string" ? headers : message;
      let safe;
      if (Array.isArray(explicit)) {
        safe = [];
        for (let i = 0; i < explicit.length; i += 2) {
          if (!protectedNames.has(explicit[i].toLowerCase())) safe.push(explicit[i], explicit[i + 1]);
        }
      } else if (explicit) {
        safe = Object.fromEntries(Object.entries(explicit).filter(([name]) => !protectedNames.has(name.toLowerCase())));
      }
      const vary = this.getHeader("Vary");
      const explicitVary = Array.isArray(explicit)
        ? explicit.filter((value, i) => i % 2 && String(explicit[i - 1]).toLowerCase() === "vary")
        : Object.entries(explicit ?? {}).filter(([name]) => name.toLowerCase() === "vary").map(([, value]) => value);
      const fields = [vary, ...explicitVary].flatMap(value => String(value ?? "").split(",")).map(value => value.trim()).filter(Boolean);
      if (!fields.some(value => value === "*" || value.toLowerCase() === "authorization")) fields.push("Authorization");
      for (const header of sharedCacheHeaders) this.removeHeader(header);
      this.setHeader("Cache-Control", protectedHeaders["cache-control"]);
      this.setHeader("X-Robots-Tag", protectedHeaders["x-robots-tag"]);
      this.setHeader("Vary", fields.join(", "));
      return typeof message === "string" ? writeHead.call(this, code, message, safe) : writeHead.call(this, code, safe);
    };

    const authorization = /^Basic (\S+)$/i.exec(request.headers.authorization ?? "");
    if (!authorization || !timingSafeEqual(hash(authorization[1]), expected)) {
      response.setHeader("WWW-Authenticate", 'Basic realm="Visit Hurghada Staging", charset="UTF-8"');
      response.writeHead(401);
      response.end();
      return;
    }
    const pathname = request.url.split("?", 1)[0];
    if (pathname === "/robots.txt" && (request.method === "GET" || request.method === "HEAD")) {
      const robots = "User-agent: *\nDisallow: /\n";
      response.setHeader("Content-Type", "text/plain; charset=utf-8");
      response.setHeader("Content-Length", Buffer.byteLength(robots));
      response.end(request.method === "HEAD" ? undefined : robots);
      return;
    }
    handler(request, response);
  });

  server.listen(Number(process.env.PORT ?? 4321), process.env.HOST ?? "0.0.0.0", () => {
    console.log("Private booking staging server listening.");
    const notificationTestKey = process.env.BOOKING_STAGING_NOTIFICATION_TEST_KEY;
    if (notificationTestKey) {
      const fixtureModule = join(__dirname, packed ? "staging" : "scripts", "run-staging-notification-test.mjs");
      import(pathToFileURL(fixtureModule).href)
        .then(({ runStagingNotificationTest }) => runStagingNotificationTest(notificationTestKey))
        .catch(error => console.error(`Staging transfer notification test failed (${error.code ?? "unknown error"}).`));
    }
    if (process.env.BOOKING_STAGING_CHECK_SMTP === "1") {
      verifySmtp().catch(error => {
        console.error(`Staging booking SMTP check failed (${error.code ?? "check SMTP configuration"}).`);
      });
    }
  });
}

start().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
