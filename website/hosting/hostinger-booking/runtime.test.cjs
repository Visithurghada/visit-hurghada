'use strict';

const assert = require('node:assert/strict');
const { request, Server } = require('node:http');
const { once } = require('node:events');
const { test } = require('node:test');
const { assertDatabaseGrants, createBookingServer, httpsOrigin, listen, readConfig } = require('./runtime.cjs');

const origin = httpsOrigin('https://booking-staging-test.visit-hurghada.de');
const password = 'local-test-preview-password';
const authorization = 'Basic ' + Buffer.from('preview:' + password).toString('base64');

test('origin and database identities are pinned and cannot cross environments', () => {
  const env = {
    HOSTINGER_BOOKING_ORIGIN: origin.origin, HOSTINGER_BOOKING_PASSWORD: password,
    BOOKING_DB_HOST: '127.0.0.1', BOOKING_DB_NAME: 'u12345_vhbookingstag2',
    BOOKING_DB_USER: 'u12345_vhbookingapp2', BOOKING_DB_PASSWORD: 'local-db-fixture-password'
  };
  assert.equal(readConfig(env, origin.origin).database, env.BOOKING_DB_NAME);
  assert.equal(readConfig({ ...env, BOOKING_DB_NAME: 'vhbookingstag2', BOOKING_DB_USER: 'vhbookingapp2' }, origin.origin).database, 'vhbookingstag2');
  assert.throws(() => readConfig({ ...env, BOOKING_DB_NAME: 'u12345_vhbookingstage2' }, origin.origin));
  assert.equal(readConfig({ ...env, BOOKING_DB_NAME: 'vhbookingstage', BOOKING_DB_USER: 'vhbookingapp' }, origin.origin).user, 'vhbookingapp');
  assert.throws(() => readConfig({ ...env, BOOKING_DB_USER: 'u12345_vhbookingapp' }, origin.origin));
  assert.throws(() => readConfig({ ...env, BOOKING_DB_NAME: 'u12345_wordpress' }, origin.origin));
  assert.throws(() => readConfig(env, 'https://other.invalid'));
  for (const value of ['http://example.test', 'https://user@example.test', 'https://example.test/path',
    'https://127.0.0.1', 'https://example.test:8443', 'https://EXAMPLE.test', 'https://x_.test']) {
    assert.throws(() => httpsOrigin(value));
  }
});

test('payment rehearsal is opt-in and requires its own database and application account', () => {
  const ordinary = {
    HOSTINGER_BOOKING_ORIGIN: origin.origin, HOSTINGER_BOOKING_PASSWORD: password,
    BOOKING_DB_HOST: '127.0.0.1', BOOKING_DB_NAME: 'u12345_vhbookingstag2',
    BOOKING_DB_USER: 'u12345_vhbookingapp2', BOOKING_DB_PASSWORD: 'local-db-fixture-password'
  };
  const isolated = { ...ordinary, BOOKING_DB_NAME: 'u12345_vhbookingpay', BOOKING_DB_USER: 'u12345_vhbookingpay' };
  const enabled = { HOSTINGER_BOOKING_PAYMENT_REHEARSAL: '1' };
  assert.equal(readConfig(ordinary, origin.origin).paymentRehearsal, false);
  assert.throws(() => readConfig(isolated, origin.origin));
  assert.throws(() => readConfig({ ...ordinary, ...enabled }, origin.origin));
  assert.throws(() => readConfig({ ...isolated, ...enabled, BOOKING_DB_USER: ordinary.BOOKING_DB_USER }, origin.origin));
  assert.equal(readConfig({ ...isolated, ...enabled }, origin.origin).paymentRehearsal, true);
});

test('schema grants reject delegation, extra schemas, roles, and wildcard names', () => {
  const config = { database: 'u123_vhbookingstag2', user: 'u123_vhbookingapp2' };
  const identity = 'u123_vhbookingapp2@localhost';
  const account = '`u123_vhbookingapp2`@`localhost`';
  const usage = 'GRANT USAGE ON *.* TO ' + account;
  const dml = 'GRANT SELECT, INSERT, UPDATE, DELETE ON `u123\\_vhbookingstag2`.* TO ' + account;
  assert.doesNotThrow(() => assertDatabaseGrants([usage, dml], config, identity));
  for (const extra of [dml + ' WITH GRANT OPTION', dml.replace('\\_', '_'), dml.replace('SELECT', 'ALL PRIVILEGES'),
    dml.replace('stag2', 'stage'), 'GRANT staff_role TO ' + account, 'GRANT SELECT ON *.* TO ' + account]) {
    assert.throws(() => assertDatabaseGrants([usage, dml, extra], config, identity));
  }
  assert.throws(() => assertDatabaseGrants([usage], config, identity));
  assert.throws(() => assertDatabaseGrants([usage, dml], config, 'u123_vhbookingapp2@%'));
});

test('LiteSpeed loader receives the first listen call without a PORT; fallback binds loopback', () => {
  const original = Server.prototype.listen;
  const calls = [];
  const server = { listen: (...args) => calls.push(args) };
  try {
    globalThis.LsNode = { listenDone: false };
    Server.prototype.realListen = original;
    Server.prototype.listen = () => {};
    listen(server, {});
    assert.deepEqual(calls, [[]]);
  } finally {
    Server.prototype.listen = original;
    delete Server.prototype.realListen;
    delete globalThis.LsNode;
  }
  assert.throws(() => listen(server, {}));
  assert.throws(() => listen(server, { PORT: '65536' }));
  listen(server, { PORT: '4477' });
  assert.deepEqual(calls[1], [4477, '127.0.0.1']);
});

test('auth covers GET, HEAD, assets and files; only configured origin reaches Astro', async (t) => {
  let accesses = 0;
  let databaseReady = true;
  const server = createBookingServer({ origin, password }, async () => {
    accesses++;
    if (!databaseReady) throw new Error('test database unavailable');
    return (req, res) => {
      assert.equal(req.headers.forwarded, undefined);
      assert.equal(req.headers['x-forwarded-for'], undefined);
      assert.equal(req.headers['x-forwarded-anything'], undefined);
      assert.equal(req.headers['x-real-ip'], undefined);
      assert.equal(req.headers.authorization, undefined);
      assert.equal(req.headers['x-forwarded-host'], origin.host);
      assert.equal(req.headers['x-forwarded-proto'], 'https');
      assert.equal(req.headers['x-forwarded-port'], '443');
      assert.ok(!req.rawHeaders.some(name => /^(?:forwarded|x-forwarded-|authorization)/i.test(name)));
      if (req.url === '/redirect') {
        res.writeHead(302, { Location: '//outside.invalid/' });
      } else {
        res.writeHead(200, {
          'Cache-Control': 'public, max-age=3600', Vary: 'Accept-Encoding', 'X-Robots-Tag': 'index',
          'Set-Cookie': ['one=1; Secure', 'two=2; Secure']
        });
      }
      res.end();
    };
  });
  t.after(() => server.close());
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const send = (path, method, headers = {}) => new Promise((resolve, reject) => {
    request({ host: '127.0.0.1', port: server.address().port, path, method, headers: { Host: origin.host, ...headers } },
      res => { res.resume(); resolve(res); }).on('error', reject).end();
  });
  const checkHeaders = (res) => {
    assert.equal(res.headers['cache-control'], 'private, no-store');
    assert.equal(res.headers['x-robots-tag'], 'noindex, nofollow');
    assert.equal(res.headers.vary, 'Authorization, Accept-Encoding');
  };
  const forwarded = { Forwarded: 'for=192.0.2.1;proto=http;host=untrusted.invalid',
    'X-Forwarded-Host': 'untrusted.invalid', 'X-Forwarded-Port': '80', 'X-Forwarded-For': '192.0.2.1',
    'X-Forwarded-Proto': 'http', 'X-Forwarded-Anything': 'untrusted', 'X-Real-IP': '192.0.2.1' };
  for (const method of ['GET', 'HEAD']) {
    for (const path of ['/en/', '/_astro/style.css', '/_astro/script.js', '/image.webp', '/font.woff2',
      '/favicon.svg', '/robots.txt', '/sitemap.xml', '/admin/bookings/', '/en/manage-booking/', '/release.json']) {
      const res = await send(path, method, forwarded);
      assert.equal(res.statusCode, 401, path);
      checkHeaders(res);
    }
  }
  assert.equal(accesses, 0);
  assert.equal((await send('/en/', 'GET', { authorization: 'Basic invalid' })).statusCode, 401);
  assert.equal((await send('/en/', 'GET', { authorization, Host: 'outside.invalid' })).statusCode, 400);
  assert.equal((await send('//outside.invalid/', 'GET', { authorization })).statusCode, 400);
  assert.equal((await send('/api/booking-requests', 'POST', { authorization, Origin: origin.origin })).statusCode, 404);
  assert.equal((await send('/%61pi/booking-requests', 'POST', { authorization, Origin: origin.origin })).statusCode, 404);
  assert.equal((await send('/dist/client/en/', 'GET', { authorization })).statusCode, 404);
  assert.equal((await send('/admin/bookings/', 'POST', { authorization, ...forwarded })).statusCode, 403);
  assert.equal((await send('/en/manage-booking/', 'POST', { authorization, Origin: 'https://outside.invalid' })).statusCode, 403);
  const ok = await send('/en/', 'GET', { authorization, ...forwarded });
  assert.equal(ok.statusCode, 200);
  checkHeaders(ok);
  assert.deepEqual(ok.headers['set-cookie'], ['one=1; Secure', 'two=2; Secure']);
  assert.equal((await send('/en/', 'HEAD', { authorization })).statusCode, 200);
  const blocked = await send('/redirect', 'GET', { authorization });
  assert.equal(blocked.statusCode, 502);
  assert.equal(blocked.headers.location, undefined);
  databaseReady = false;
  assert.equal((await send('/en/', 'GET', { authorization })).statusCode, 503);
});
