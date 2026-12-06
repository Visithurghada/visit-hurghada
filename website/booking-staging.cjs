"use strict";

const { existsSync } = require("node:fs");
const { join } = require("node:path");
const { pathToFileURL } = require("node:url");

const outputEntry = join(__dirname, "server", "entry.mjs");
const astroEntry = existsSync(outputEntry) ? outputEntry : join(__dirname, "dist", "server", "entry.mjs");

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
  });
}

start().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
