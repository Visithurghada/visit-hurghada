'use strict';

const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const { once } = require('node:events');
const { createServer } = require('node:net');
const { request } = require('node:http');
const { randomBytes } = require('node:crypto');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test } = require('node:test');
const { createProbe, grantsMatchDatabase, readConfig } = require('./probe.cjs');

const password = randomBytes(24).toString('hex');
const auth = 'Basic ' + Buffer.from('probe:' + password).toString('base64');
const defaultHost = 'fixture.hostingersite.com';
const customHost = 'booking-probe-test.visit-hurghada.de';
const env = { PORT: '4321', VH_PROBE_PASSWORD: password, VH_PROBE_ORIGIN: 'https://' + defaultHost };

async function start(t, config, connect) {
  const server = createProbe(config, connect);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  return (path, options = {}) => send(base + path, {
    ...options, headers: { host: config.expectedHost ?? defaultHost, ...options.headers }
  });
}

function send(target, options) {
  return new Promise((resolve, reject) => {
    const req = request(target, options, async response => {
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

test('configuration accepts only an isolated local database identity', () => {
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
  const fallback = customHost;
  const custom = { ...env, ...database, VH_PROBE_ORIGIN: 'https://' + fallback,
    VH_PROBE_DB_NAME: 'u12345_vhbookingctest', VH_PROBE_DB_USER: 'u12345_vhbookingctest' };
  assert.equal(readConfig(custom).database.database, custom.VH_PROBE_DB_NAME);
  assert.ok('vhbookingctest'.length <= 14, 'Hostinger dashboard suffix length');
  assert.equal(readConfig({ ...custom, VH_PROBE_DB_NAME: 'u12345_vhbookingcustomtest', VH_PROBE_DB_USER: 'u12345_vhbookingcustomtest' }).database, null);
  assert.equal(readConfig({ ...custom, ...database }).database, null);
  assert.equal(readConfig({ ...custom, VH_PROBE_ORIGIN: env.VH_PROBE_ORIGIN }).database, null);
  assert.equal(readConfig({ ...custom, VH_PROBE_DB_USER: 'u99999_vhbookingctest' }).database, null);
  assert.equal(readConfig({ ...custom, VH_PROBE_DB_NAME: 'u12345_vhbookingctest2' }).database, null);
  assert.equal(readConfig({ ...custom, VH_PROBE_ORIGIN: undefined }).database, null);
  assert.equal(readConfig({ ...env, VH_PROBE_ORIGIN: 'https://' + fallback }).expectedHost, fallback);
  for (const origin of ['http://' + fallback, 'https://' + fallback + '/proxy', 'https://visit-hurghada.de']) {
    assert.equal(readConfig({ ...env, VH_PROBE_ORIGIN: origin }).expectedHost, null);
  }
});

test('grants must include the exact schema and exclude global access and delegation', () => {
  const suffix = " TO 'fixture'@'localhost'";
  const usage = 'GRANT USAGE ON *.*' + suffix;
  const scoped = 'GRANT SELECT ON `u12345\\_vhbookingtest`.*' + suffix;
  assert.equal(grantsMatchDatabase([usage, scoped], 'u12345_vhbookingtest'), true);
  const scope = ' ON `u12345\\_vhbookingctest`.*' + suffix;
  assert.equal(grantsMatchDatabase([usage, 'GRANT SELECT' + scope], 'u12345_vhbookingctest', true), true);
  for (const privileges of ['ALL PRIVILEGES', 'SELECT, INSERT', 'DELETE']) {
    assert.equal(grantsMatchDatabase([usage, 'GRANT ' + privileges + scope], 'u12345_vhbookingctest', true), false);
  }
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
      assert.equal(response.headers.get('vary'), 'Authorization, Accept-Encoding');
    }
  }
  assert.equal((await get('/', { headers: { authorization: 'Basic invalid' } })).status, 401);
  const headers = { authorization: auth };
  const authorized = await get('/', { headers });
  assert.equal((await authorized.json()).databaseConfigured, false);
  for (const [response, status] of [
    [authorized, 200],
    [await get('/', { headers, method: 'HEAD' }), 200],
    [await get('/_probe/database', { headers }), 503],
    [await get('/_probe/database', { headers, method: 'POST' }), 405],
    [await get('/api/booking-requests', { headers }), 404],
    [await get('/'), 401]
  ]) {
    assert.equal(response.status, status);
    assert.equal(response.headers.get('vary'), 'Authorization, Accept-Encoding');
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
  }
});

test('reports MariaDB version, UTC, transactions, and isolated grants', {
  skip: process.env.VH_PROBE_INTEGRATION !== '1' ? 'requires the isolated MariaDB fixture' : false
}, async t => {
  const config = readConfig({ ...env, ...process.env, VH_PROBE_PASSWORD: password });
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
  if (config.customOrigin) {
    const { createConnection } = require('mysql2/promise');
    const connection = await createConnection(config.database);
    try {
      await assert.rejects(connection.query('USE vhbookingtest'), { code: 'ER_DBACCESS_DENIED_ERROR' });
    } finally {
      connection.destroy();
    }
  }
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

test('custom-domain authority and authentication are independent of forwarding claims', async t => {
  const get = await start(t, readConfig({ ...env, VH_PROBE_ORIGIN: 'https://' + customHost }));
  const spoofed = {
    forwarded: 'for=203.0.113.254;host=spoof.invalid;proto=http',
    'x-forwarded-host': 'spoof.invalid', 'x-forwarded-proto': 'http', 'x-forwarded-port': '81',
    'x-forwarded-for': '203.0.113.254', 'x-real-ip': '203.0.113.254'
  };
  assert.equal((await get('/_probe/ingress', { headers: spoofed })).status, 401);
  for (const headers of [{ authorization: auth }, { ...spoofed, authorization: auth }]) {
    const ingress = await get('/_probe/ingress', { headers });
    assert.equal(ingress.status, 200);
    assert.deepEqual(await ingress.json(), {
      hostMatches: true, forwardingPolicy: 'ignore-untrusted', clientIdentity: 'unavailable'
    });
    assert.equal((await get('/', { headers })).status, 200);
  }
  const rejected = await get('/', {
    headers: { authorization: auth, host: 'spoof.invalid', 'x-forwarded-host': customHost }
  });
  assert.equal(rejected.status, 421);
  assert.equal(rejected.headers.get('cache-control'), 'private, no-store');
  assert.equal(rejected.headers.get('vary'), 'Authorization, Accept-Encoding');
});

test('a Node loader starts the authenticated probe on its numeric PORT within three seconds', async t => {
  const reservation = createServer().listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const { port } = reservation.address();
  await new Promise((resolve, reject) => reservation.close(error => error ? reject(error) : resolve()));

  const loader = `
    const assert = require('node:assert/strict');
    const net = require('node:net');
    const listen = net.Server.prototype.listen;
    let called = false;
    net.Server.prototype.listen = function (port) {
      assert.equal(port, Number(process.env.PORT));
      called = true;
      this.once('listening', () => process.send({ port: this.address().port }));
      return listen.call(this, port);
    };
    require('./server.cjs');
    assert.equal(called, true, 'Hostinger must find listen() called when require returns');
  `;
  const child = spawn(process.execPath, ['-e', loader], {
    cwd: __dirname,
    env: { ...process.env, ...env, PORT: String(port), VH_PROBE_DB_PASSWORD: '' },
    stdio: ['ignore', 'ignore', 'inherit', 'ipc']
  });
  t.after(() => child.kill());
  const message = once(child, 'message', { signal: AbortSignal.timeout(3000) });
  const exited = once(child, 'exit').then(([code]) => {
    throw new Error(`The managed entrypoint stopped before listening (exit ${code})`);
  });
  const [ready] = await Promise.race([message, exited]);
  assert.equal(ready.port, port);

  const base = `http://127.0.0.1:${port}`;
  const anonymous = await fetch(base + '/', { signal: AbortSignal.timeout(3000) });
  assert.equal(anonymous.status, 401);
  assert.equal(anonymous.headers.get('cache-control'), 'private, no-store');
  assert.equal(anonymous.headers.get('x-robots-tag'), 'noindex, nofollow');
  const authorized = await send(base + '/', {
    headers: { authorization: auth, host: defaultHost }, signal: AbortSignal.timeout(3000)
  });
  assert.equal(authorized.status, 200);
  assert.equal((await authorized.json()).databaseConfigured, false);
});

test('a standalone loader requires a valid numeric PORT and ignores a bare LiteSpeed flag', () => {
  for (const port of ['', '0', '-1', '65536', 'abc', '1e3']) {
    const { status, stderr } = spawnSync(process.execPath, ['-e',
      "globalThis.LsNode = { listenDone: false }; require('./server.cjs')"
    ], { cwd: __dirname, env: { ...process.env, PORT: port }, encoding: 'utf8', timeout: 3000 });
    assert.equal(status, 1);
    assert.match(stderr, /numeric PORT is required outside the LiteSpeed loader/);
  }
});

test('the LiteSpeed loader starts on its supplied Unix socket with no numeric PORT', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'vh-probe-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const socketPath = join(dir, 'probe.sock');
  const loader = `
    const assert = require('node:assert/strict');
    const { Server } = require('node:http');
    globalThis.LsNode = { listenDone: false };
    Server.prototype.realListen = Server.prototype.listen;
    Server.prototype.listen = function (...args) {
      assert.deepEqual(args, []);
      assert.equal(LsNode.listenDone, false);
      LsNode.listenDone = true;
      return this.realListen({ path: process.env.LSNODE_SOCKET }, () => process.send('listening'));
    };
    require('./server.cjs');
    assert.equal(LsNode.listenDone, true);
  `;
  const childEnv = { ...process.env, ...env, LSNODE_SOCKET: socketPath, VH_PROBE_DB_PASSWORD: '' };
  delete childEnv.PORT;
  const child = spawn(process.execPath, ['-e', loader], {
    cwd: __dirname, env: childEnv, stdio: ['ignore', 'ignore', 'inherit', 'ipc']
  });
  const exited = once(child, 'exit');
  t.after(async () => {
    child.kill();
    await exited;
  });

  const [message] = await Promise.race([
    once(child, 'message', { signal: AbortSignal.timeout(3000) }),
    exited.then(([code]) => { throw new Error(`The LiteSpeed entrypoint stopped before listening (exit ${code})`); })
  ]);
  assert.equal(message, 'listening');
  const get = headers => new Promise((resolve, reject) => {
    const req = request({ socketPath, path: '/', headers: { host: defaultHost, ...headers }, signal: AbortSignal.timeout(3000) },
      response => { response.resume(); resolve(response); });
    req.on('error', reject);
    req.end();
  });
  const anonymous = await get({ 'x-forwarded-proto': 'https' });
  assert.equal(anonymous.statusCode, 401);
  assert.equal(anonymous.headers['cache-control'], 'private, no-store');
  assert.equal(anonymous.headers['x-robots-tag'], 'noindex, nofollow');
  assert.equal((await get({ authorization: auth })).statusCode, 200);
});

test('database diagnostics are authenticated, allowlisted and contain no driver secrets', async t => {
  const config = readConfig({ ...env, VH_PROBE_ORIGIN: 'https://' + customHost,
    VH_PROBE_DB_HOST: '127.0.0.1', VH_PROBE_DB_NAME: 'u12345_vhbookingctest',
    VH_PROBE_DB_USER: 'u12345_vhbookingctest', VH_PROBE_DB_PASSWORD: 'secret-fixture' });
  assert.ok(config.database);
  const failure = code => Object.assign(new Error('secret-fixture raw SQL and grants'), { code });
  const fixtures = [
    ['connection', 'ACCESS_DENIED', async () => { throw failure('ER_ACCESS_DENIED_ERROR'); }],
    ['connection', 'CONNECTION_REFUSED', async () => { throw failure('ECONNREFUSED'); }],
    ['connection', 'CHECK_FAILED', async () => { throw failure('secret-fixture'); }],
    ['session', 'TIMEOUT', async () => connection('session')],
    ['identity', 'IDENTITY_MISMATCH', async () => connection('identity')],
    ['grants', 'GRANT_SCOPE_MISMATCH', async () => connection('grants')],
    ['grants', 'ACCESS_DENIED', async () => connection('grant-query')],
    ['engine', 'CONNECTION_LOST', async () => connection('engine')]
  ];
  let destroyed = 0;
  function connection(fail) {
    return {
      async query({ sql }) {
        if (sql.startsWith('SET')) {
          if (fail === 'session') throw failure('PROTOCOL_SEQUENCE_TIMEOUT');
          return [];
        }
        if (sql.startsWith('SELECT')) return [[{ db: fail === 'identity' ? 'wrong' : config.database.database,
          version: '11.4.0-MariaDB', zone: '+00:00' }]];
        if (sql.startsWith('SHOW GRANTS')) {
          if (fail === 'grant-query') throw failure('ER_SPECIFIC_ACCESS_DENIED_ERROR');
          return [[{ grant: fail === 'grants' ? 'GRANT ALL ON *.* TO fixture' :
            'GRANT SELECT ON `u12345\\_vhbookingctest`.* TO fixture' }]];
        }
        throw failure('PROTOCOL_CONNECTION_LOST');
      },
      destroy() { destroyed++; }
    };
  }
  for (const [step, code, connect] of fixtures) {
    const get = await start(t, config, connect);
    const anonymous = await get('/_probe/database');
    assert.equal(anonymous.status, 401);
    assert.equal(await anonymous.text(), '');
    const response = await get('/_probe/database', { headers: { authorization: auth } });
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.equal(response.headers.get('vary'), 'Authorization, Accept-Encoding');
    assert.deepEqual(await response.json(), { reason: 'database-check-failed', step, code });
    const head = await get('/_probe/database', { method: 'HEAD', headers: { authorization: auth } });
    assert.equal(head.status, 503);
    assert.equal(await head.text(), '');
  }
  assert.equal(destroyed, 10);
});
