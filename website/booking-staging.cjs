"use strict";

const { join } = require("node:path");
const { pathToFileURL } = require("node:url");

const { existsSync } = require("node:fs");
const packed = existsSync(join(__dirname, "server", "entry.mjs"));
const astroEntry = join(__dirname, packed ? "" : "dist", "server", "entry.mjs");

async function verifySmtp(sendTest) {
  const smtpModule = join(__dirname, packed ? "staging" : "src/server", "booking-smtp.mjs");
  const { createBookingSmtpTransport } = await import(pathToFileURL(smtpModule).href);
  const transport = createBookingSmtpTransport();
  try {
    await transport.verify();
    console.log("Staging booking SMTP connection and login verified.");
    if (!sendTest) return;

    // Claim this send atomically so concurrent workers and restarts of this release cannot duplicate it.
    const { writeFile } = require("node:fs/promises");
    try {
      await writeFile(join(__dirname, ".staging-mail-test-claimed"), "", { flag: "wx", mode: 0o600 });
    } catch (error) {
      if (error.code === "EEXIST") return;
      throw error;
    }
    const recipient = "info@visit-hurghada.de";
    const result = await transport.sendMail({
      from: process.env.BOOKING_SMTP_USER,
      to: recipient,
      subject: "[STAGING TEST] Visit Hurghada booking email",
      text: "This is an approved email delivery test from Visit Hurghada staging. No booking or payment was created."
    });
    if (!result.accepted.includes(recipient)) throw new Error("SMTP did not accept the test recipient");
    console.log("Staging booking test email accepted by SMTP.");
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

  const server = createServer((request, response) => {
    response.setHeader("X-Robots-Tag", "noindex, nofollow");
    const setHeader = response.setHeader;
    response.setHeader = function (name, value) {
      // Astro normally marks fingerprinted assets public and cacheable.
      return setHeader.call(this, name, name.toLowerCase() === "cache-control" ? "private, no-store" : value);
    };
    response.setHeader("Cache-Control", "private, no-store");
    const authorization = /^Basic (\S+)$/i.exec(request.headers.authorization ?? "");
    if (!authorization || !timingSafeEqual(hash(authorization[1]), expected)) {
      response.setHeader("WWW-Authenticate", 'Basic realm="Visit Hurghada Staging", charset="UTF-8"');
      response.writeHead(401);
      response.end();
      return;
    }
    handler(request, response);
  });

  server.listen(Number(process.env.PORT ?? 4321), process.env.HOST ?? "0.0.0.0", () => {
    console.log("Private booking staging server listening.");
    const sendTest = process.env.BOOKING_STAGING_SEND_TEST_EMAIL === "1";
    if (process.env.BOOKING_STAGING_CHECK_SMTP === "1" || sendTest) {
      verifySmtp(sendTest).catch(error => {
        console.error(`Staging booking SMTP check failed (${error.code ?? "check SMTP configuration"}).`);
      });
    }
  });
}

start().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
