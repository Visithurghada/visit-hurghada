'use strict';

const assert = require('node:assert/strict');
const { once } = require('node:events');
const { request } = require('node:http');
const { randomBytes } = require('node:crypto');
const { test } = require('node:test');
const { createProbe, grantsMatchDatabase, readConfig } = require('./server.cjs');

const password = randomBytes(24).toString('hex');
const auth = 'Basic ' + Buffer.from('probe:' + password).toString('base64');
const env = { PORT: '4321', VH_PROBE_PASSWORD: password };

async function start(t, config) {
  const server = createProbe(config);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  return (path, options) => new Promise((resolve, reject) => {
    const req = request(base + path, options, async response => {
      try {
        const chunks = [];
        for await (const chunk of response) chunks.push(chunk);
        resolve(new Response(Buffer.concat(chunks), { status: response.statusCode, headers: response.headers }));
      } catch (error) {
        reject(error);
      }
    });
    req.on('error', reject);
    req.end();
  });
}

test('configuration accepts only the managed port and isolated local database identity', () => {
  for (const port of ['', '0', '-1', '65536', 'abc']) {
    assert.throws(() => readConfig({ ...env, PORT: port }), /Managed PORT/);
  }
  const database = {
    VH_PROBE_DB_HOST: 'localhost',
    VH_PROBE_DB_NAME: 'u12345_vhbookingtest',
    VH_PROBE_DB_USER: 'u12345_vhbookingtest',
    VH_PROBE_DB_PASSWORD: 'fixture-only'
  };
  assert.equal(readConfig({ ...env, ...database }).database.database, database.VH_PROBE_DB_NAME);
  assert.equal(readConfig({ ...env, ...database, VH_PROBE_DB_HOST: 'example.com' }).database, null);
  assert.equal(readConfig({ ...env, ...database, VH_PROBE_DB_NAME: 'wordpress' }).database, null);
  assert.equal(readConfig({ ...env, ...database, VH_PROBE_DB_USER: 'root' }).database, null);
  assert.equal(readConfig({ ...env, VH_PROBE_PASSWORD: 'bad-password' }).authorization, null);
});

test('grants must include the exact schema and exclude global access and delegation', () => {
  const suffix = " TO 'fixture'@'localhost'";
  const usage = 'GRANT USAGE ON *.*' + suffix;
  const scoped = 'GRANT SELECT ON `u12345\\_vhbookingtest`.*' + suffix;
  assert.equal(grantsMatchDatabase([usage, scoped], 'u12345_vhbookingtest'), true);
  for (const grants of [
    [], [usage], [scoped + ' WITH GRANT OPTION'], [scoped, 'GRANT SELECT ON *.*' + suffix],
    [scoped, 'GRANT SELECT ON `wordpress`.*' + suffix],
    ['GRANT SELECT ON `u12345_vhbookingtest`.*' + suffix], ['GRANT admin' + suffix]
  ]) {
    assert.equal(grantsMatchDatabase(grants, 'u12345_vhbookingtest'), false);
  }
});

test('an unconfigured probe stays closed even when a client supplies credentials', async t => {
  const get = await start(t, readConfig({ PORT: '4321' }));
  assert.equal((await get('/', { headers: { authorization: auth } })).status, 401);
});

test('probe is private for GET and HEAD and never accepts a booking', async t => {
  const get = await start(t, readConfig(env));
  for (const path of ['/', '/_probe/database', '/api/booking-requests', '/robots.txt']) {
    for (const method of ['GET', 'HEAD']) {
      const response = await get(path, { method });
      assert.equal(response.status, 401);
      assert.match(response.headers.get('www-authenticate'), /^Basic /);
      assert.equal(response.headers.get('cache-control'), 'private, no-store');
      assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
      assert.equal(response.headers.get('vary'), 'Authorization');
    }
  }
  assert.equal((await get('/', { headers: { authorization: 'Basic invalid' } })).status, 401);
  const headers = { authorization: auth };
  const authorized = await get('/', { headers });
  assert.equal((await authorized.json()).databaseConfigured, false);
  assert.equal((await get('/_probe/database', { headers })).status, 503);
  assert.equal((await get('/_probe/database', { headers, method: 'POST' })).status, 405);
  assert.equal((await get('/api/booking-requests', { headers })).status, 404);
});

test('reports MariaDB version, UTC, transactions, and isolated grants', {
  skip: process.env.VH_PROBE_INTEGRATION !== '1' ? 'requires the isolated MariaDB fixture' : false
}, async t => {
  const config = readConfig({ ...process.env, ...env });
  assert.ok(config.database);
  const get = await start(t, config);
  const response = await get('/_probe/database', { headers: { authorization: auth } });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.match(body.version, /^11\.4\.\d+$/);
  for (const flag of ['reachable', 'mariadb', 'utcSession', 'transactionalInnoDB', 'databaseScopedGrants']) {
    assert.equal(body[flag], true, flag);
  }
  assert.deepEqual(Object.keys(body).sort(),
    ['databaseScopedGrants', 'mariadb', 'reachable', 'transactionalInnoDB', 'utcSession', 'version']);
});

test('forwarding headers never substitute for authentication or verified ingress', async t => {
  const host = 'fixture.hostingersite.com';
  const get = await start(t, readConfig({ ...env, VH_PROBE_ORIGIN: 'https://' + host }));
  const forged = {
    host, 'x-forwarded-proto': 'https', 'x-forwarded-host': 'spoof.invalid', 'x-forwarded-port': '81',
    forwarded: 'for=203.0.113.254;host=spoof.invalid;proto=https', 'x-forwarded-for': '203.0.113.254'
  };
  assert.equal((await get('/_probe/ingress', { headers: forged })).status, 401);
  assert.equal((await get('/_probe/ingress', { headers: { ...forged, authorization: 'Basic invalid' } })).status, 401);
  const spoofed = await get('/_probe/ingress', { headers: { ...forged, authorization: auth } });
  assert.deepEqual(await spoofed.json(), {
    hostMatches: true, httpsForwarded: true, forwardedHostMatches: false, forwardedPortMatches: false,
    clientMarkerSeen: true, forwardedMarkerSeen: true
  });
  const missing = await get('/_probe/ingress', { headers: { authorization: auth, host } });
  assert.equal((await missing.json()).httpsForwarded, false);
  const chained = await get('/_probe/ingress', {
    headers: { authorization: auth, host, 'x-forwarded-proto': 'https, http' }
  });
  assert.equal((await chained.json()).httpsForwarded, false);
  const clean = await get('/_probe/ingress', {
    headers: { authorization: auth, host, 'x-forwarded-proto': 'https', 'x-forwarded-host': host }
  });
  assert.deepEqual(await clean.json(), {
    hostMatches: true, httpsForwarded: true, forwardedHostMatches: true, forwardedPortMatches: true,
    clientMarkerSeen: false, forwardedMarkerSeen: false
  });
});
