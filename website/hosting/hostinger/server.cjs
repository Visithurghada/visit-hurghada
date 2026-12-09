'use strict';

const { createHash, timingSafeEqual } = require('node:crypto');
const { createReadStream } = require('node:fs');
const { stat } = require('node:fs/promises');
const { createServer } = require('node:http');
const { join } = require('node:path');
const { pipeline } = require('node:stream/promises');

const port = Number(process.env.PORT);
const username = process.env.VH_PREVIEW_USERNAME ?? '';
const password = process.env.VH_PREVIEW_PASSWORD ?? '';
if (!/^[a-zA-Z0-9._-]{1,48}$/.test(username) || !/^[a-f0-9]{48}$/.test(password)
  || !Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('Set the managed PORT and generated private preview credentials before starting.');
}
const { pages, assets, revision } = require('./preview-manifest.json');
const content = join(__dirname, 'preview-content');
const digest = value => createHash('sha256').update(value).digest();
const expected = digest('Basic ' + Buffer.from(username + ':' + password, 'ascii').toString('base64'));
const authorized = value => timingSafeEqual(expected, digest(value ?? ''));
const routes = new Map([...Object.entries(pages), ...Object.entries(assets)]);

const server = createServer(async (request, response) => {
  response.setHeader('Cache-Control', 'private, no-store');
  response.setHeader('X-Robots-Tag', 'noindex, nofollow');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('Vary', 'Authorization');

  if (!authorized(request.headers.authorization)) {
    response.writeHead(401, { 'WWW-Authenticate': 'Basic realm="Visit Hurghada private review", charset="UTF-8"' }).end();
    return;
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }

  // Match exact origin-form paths. The query stays opaque and never enters a filesystem path.
  const path = request.url.split('?', 1)[0];
  const file = routes.get(path);
  if (!file) {
    response.writeHead(404).end();
    return;
  }

  const filename = join(content, file.name);
  try {
    const { size } = await stat(filename);
    response.writeHead(200, {
      'Content-Length': size, 'Content-Type': file.type, 'X-Visit-Hurghada-Revision': revision
    });
    if (request.method === 'HEAD') response.end();
    else await pipeline(createReadStream(filename), response);
  } catch {
    if (!response.headersSent) response.writeHead(503).end();
    else response.destroy();
  }
});

// hPanel owns public HTTPS and the managed listener port.
server.listen(port);
