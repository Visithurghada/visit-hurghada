'use strict';

const { createHash, timingSafeEqual } = require('node:crypto');
const { createServer, Server } = require('node:http');
const { isIP } = require('node:net');

const protectedHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  Vary: 'Authorization, Accept-Encoding'
};

function httpsOrigin(value) {
  const url = new URL(value);
  if (value !== url.origin || url.protocol !== 'https:' ||
      !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(url.hostname) ||
      url.hostname.length > 253 || url.port) {
    throw new Error('An exact HTTPS origin with a DNS hostname is required');
  }
  return url;
}

function readConfig(env, builtOrigin) {
  const origin = httpsOrigin(env.HOSTINGER_BOOKING_ORIGIN);
  if (origin.origin !== builtOrigin) throw new Error('Runtime origin must match the packaged origin');
  const { HOSTINGER_BOOKING_PASSWORD: password, BOOKING_DB_NAME: database,
    BOOKING_DB_USER: user, BOOKING_DB_PASSWORD: dbPassword } = env;
  if (!password || password.length < 24 || /[^\x21-\x7e]/.test(password) || password === dbPassword) {
    throw new Error('A distinct preview password of at least 24 printable ASCII characters is required');
  }
  const paymentRehearsal = env.HOSTINGER_BOOKING_PAYMENT_REHEARSAL === '1';
  const schema = database?.match(/^(u\d+_)?vhbookingstag(e|2)$/);
  const paymentSchema = database?.match(/^(u\d+_)?vhbookingpay$/);
  const expectedUser = paymentRehearsal
    ? paymentSchema && (paymentSchema[1] ?? '') + 'vhbookingpay'
    : schema && (schema[1] ?? '') + (schema[2] === '2' ? 'vhbookingapp2' : 'vhbookingapp');
  if (!expectedUser || user !== expectedUser || env.BOOKING_DB_HOST !== '127.0.0.1' ||
      (env.BOOKING_DB_PORT && env.BOOKING_DB_PORT !== '3306') || !dbPassword) {
    throw new Error('Select one allowlisted isolated MariaDB schema and its dedicated application account');
  }
  return { origin, password, database, user, dbPassword, paymentRehearsal };
}

function assertDatabaseGrants(grants, { database, user }, account) {
  // CURRENT_USER is the database-selected grant identity. A wildcard host
  // account is never acceptable, even if its grants are schema-scoped.
  const [name, host, extra] = String(account).split('@');
  if (name !== user || extra !== undefined || (host !== 'localhost' && !isIP(host))) {
    throw new Error('Unexpected MariaDB account');
  }
  // An unescaped underscore in a database-level grant is a wildcard.
  const schema = database.replaceAll('_', '\\_');
  let schemaAccess = false;
  for (const grant of grants) {
    const match = /^GRANT (.+) ON (\S+) TO /i.exec(grant);
    if (!match || /\bWITH GRANT OPTION\b/i.test(grant)) throw new Error('Unexpected MariaDB grant');
    if (match[1] === 'USAGE' && match[2] === '*.*') continue;
    if (schemaAccess || match[2] !== '`' + schema + '`.*' ||
        match[1].split(', ').sort().join(',') !== 'DELETE,INSERT,SELECT,UPDATE') {
      throw new Error('Only schema-scoped application DML grants are permitted');
    }
    schemaAccess = true;
  }
  if (!schemaAccess) throw new Error('Isolated MariaDB grants are missing');
}

function listen(server, env = process.env) {
  const { listen: current, realListen } = Server.prototype;
  if (globalThis.LsNode?.listenDone === false && typeof realListen === 'function' && current !== realListen) {
    return server.listen();
  }
  const port = Number(env.PORT);
  if (!/^\d{1,5}$/.test(env.PORT ?? '') || port < 1 || port > 65535) {
    throw new Error('A numeric PORT is required outside the LiteSpeed loader');
  }
  return server.listen(port, '127.0.0.1');
}

function stripped(name) {
  name = name.toLowerCase();
  return name === 'forwarded' || name.startsWith('x-forwarded-') || name === 'x-real-ip' ||
    name === 'authorization' || name === 'proxy-authorization';
}

const digest = (value) => createHash('sha256').update(value).digest();

function createBookingServer(config, loadHandler) {
  const expected = digest('preview:' + config.password);
  return createServer(async (req, res) => {
    // Match response protection even when Astro writes its own headers.
    const writeHead = res.writeHead;
    res.writeHead = function (status, message, headers) {
      const provided = typeof message === 'string' ? headers : message;
      if (Array.isArray(provided)) {
        for (let i = 0; i < provided.length; i += 2) this.appendHeader(provided[i], provided[i + 1]);
      } else {
        for (const [key, value] of Object.entries(provided ?? {})) this.setHeader(key, value);
      }
      for (const [key, value] of Object.entries(protectedHeaders)) this.setHeader(key, value);
      if (status >= 300 && status < 400 && this.hasHeader('Location')) {
        const location = String(this.getHeader('Location'));
        if (!URL.canParse(location, config.origin) || new URL(location, config.origin).origin !== config.origin.origin) {
          this.removeHeader('Location');
          status = 502;
        }
      }
      return typeof message === 'string' ? writeHead.call(this, status, message) : writeHead.call(this, status);
    };
    const stop = (status) => { res.statusCode = status; res.end(); };
    const target = req.url ?? '';
    if (req.headers.host !== config.origin.host || !/^\/(?!\/)/.test(target) ||
        /[\\\u0000-\u0020\u007f]/.test(target) || !URL.canParse(target, config.origin)) return stop(400);
    const auth = /^Basic ([a-z0-9+/]+={0,2})$/i.exec(req.headers.authorization ?? '');
    const credentials = auth ? Buffer.from(auth[1], 'base64') : Buffer.alloc(0);
    if (!timingSafeEqual(expected, digest(credentials))) {
      res.setHeader('WWW-Authenticate', 'Basic realm="Visit Hurghada private booking", charset="UTF-8"');
      return stop(401);
    }
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(target, config.origin).pathname);
    } catch {
      return stop(400);
    }
    if (/%2f|%5c/i.test(target.split('?')[0]) || /[\\\u0000-\u001f\u007f]/.test(pathname)) return stop(400);
    // Do not hand API calls or deployment internals off to the bundled app.
    if (/^\/(?:api|dist|database|node_modules)(?:\/|$)/i.test(pathname) ||
        /(?:^|\/)\./.test(pathname) || /^\/(?:server\.cjs|runtime\.cjs|package(?:-lock)?\.json|release\.json)$/i.test(pathname)) {
      return stop(404);
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers.origin !== config.origin.origin) return stop(403);
    for (const name of Object.keys(req.headers)) {
      if (stripped(name)) delete req.headers[name];
    }
    req.rawHeaders = req.rawHeaders.filter((value, i, raw) => !stripped(raw[i - i % 2]));
    // Adapter inputs generated from the source-pinned origin. They do not prove
    // transport security or identity at ingress.
    req.headers['x-forwarded-proto'] = 'https';
    req.headers['x-forwarded-host'] = config.origin.host;
    req.headers['x-forwarded-port'] = '443';
    try {
      const handler = await loadHandler();
      await handler(req, res);
    } catch {
      if (res.headersSent) res.destroy();
      else stop(503);
    }
  });
}

module.exports = { assertDatabaseGrants, createBookingServer, httpsOrigin, listen, readConfig };
