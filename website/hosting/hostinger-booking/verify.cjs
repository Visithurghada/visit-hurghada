'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { randomBytes, scryptSync } = require('node:crypto');
const { request, createServer } = require('node:http');
const { once } = require('node:events');
const { resolve } = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');

async function verify() {
  const packageRoot = resolve(process.argv[2]);
  const { origin } = require(resolve(packageRoot, 'release.json'));
  const hostname = new URL(origin).host;
  const previewPassword = randomBytes(32).toString('base64url');
  const authorization = 'Basic ' + Buffer.from('preview:' + previewPassword).toString('base64');
  const salt = randomBytes(16);
  const adminPassword = randomBytes(24).toString('base64url');
  const accounts = [{
    id: 'fixture-admin', role: 'administrator', salt: salt.toString('hex'),
    passwordHash: scryptSync(adminPassword, salt, 64).toString('hex')
  }];
  const temporary = createServer().listen(0, '127.0.0.1');
  await once(temporary, 'listening');
  const { port } = temporary.address();
  await new Promise(resolve => temporary.close(resolve));
  const child = spawn(process.execPath, ['server.cjs'], {
    cwd: packageRoot,
    env: { ...process.env, HOSTINGER_BOOKING_ORIGIN: origin, HOSTINGER_BOOKING_PASSWORD: previewPassword,
      PORT: String(port), BOOKING_ADMIN_ENABLED: '1', BOOKING_CUSTOMER_PORTAL_ENABLED: '1',
      BOOKING_ADMIN_ACCOUNTS: JSON.stringify(accounts) },
    stdio: ['ignore', 'pipe', 'inherit']
  });
  const done = once(child, 'exit');
  let startupLog = '';
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', chunk => {
    startupLog += chunk;
    process.stdout.write(chunk);
  });
  try {
    const send = (path, method, headers = {}, body) => new Promise((resolve, reject) => {
      request({ host: '127.0.0.1', port, path, method, headers: { Host: hostname, ...headers }, timeout: 5000 },
        res => {
          res.setEncoding('utf8');
          let text = '';
          res.on('data', chunk => text += chunk);
          res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }));
        }).on('timeout', function () { this.destroy(new Error('request timeout')); }).on('error', reject).end(body);
    });
    let started;
    for (let attempt = 0; attempt < 50; attempt++) {
      started = await send('/en/', 'GET').catch(() => undefined);
      if (started || child.exitCode !== null) break;
      await delay(100);
    }
    assert.equal(started?.status, 401, 'managed entrypoint rejected anonymous traffic');
    const spoof = { authorization, Forwarded: 'for=192.0.2.1;proto=http;host=untrusted.invalid',
      'X-Forwarded-Host': 'untrusted.invalid', 'X-Forwarded-Proto': 'http', 'X-Forwarded-Port': '80',
      'X-Forwarded-For': '192.0.2.1' };
    const home = await send('/en/', 'GET', spoof);
    assert.equal(home.status, 200);
    assert.equal(home.headers['cache-control'], 'private, no-store');
    assert.equal(home.headers['x-robots-tag'], 'noindex, nofollow');
    assert.equal(home.headers.vary, 'Authorization, Accept-Encoding');
    const image = /(?:src|href)="(\/[^"]+?\.(?:webp|svg|png))"/.exec(home.text)?.[1];
    assert.ok(image, 'built homepage references an image');
    assert.equal((await send(image, 'HEAD')).status, 401);
    assert.equal((await send(image, 'HEAD', spoof)).status, 200);
    assert.equal((await send('/de/', 'GET', spoof)).status, 200);
    assert.equal((await send('/admin/bookings/', 'GET', spoof)).status, 200);
    assert.equal((await send('/en/manage-booking/', 'GET', spoof)).status, 200);
    assert.equal((await send('/de/buchung-verwalten/', 'GET', spoof)).status, 200);
    assert.equal((await send('/api/booking-requests', 'POST', { ...spoof, Origin: origin })).status, 404);
    assert.equal((await send('/api/synthetic-payment-events', 'POST', { ...spoof, Origin: origin })).status, 404);
    assert.equal((await send('/de/buchung-verwalten/', 'POST', { ...spoof, Origin: 'https://untrusted.invalid' })).status, 403);
    const form = new URLSearchParams({ action: 'login', operator: 'fixture-admin', password: adminPassword }).toString();
    const browser = { ...spoof, Origin: origin, 'Content-Type': 'application/x-www-form-urlencoded',
      'Content-Length': Buffer.byteLength(form) };
    const login = await send('/admin/bookings/', 'POST', browser, form);
    assert.equal(login.status, 303);
    assert.equal(login.headers.location, '/admin/bookings/');
    const cookie = login.headers['set-cookie'][0];
    assert.match(cookie, /^__Host-vh-booking-admin=/);
    for (const attribute of [/; Secure/i, /; HttpOnly/i, /; SameSite=Strict/i, /; Path=\/(?:;|$)/i]) assert.match(cookie, attribute);
    assert.ok(!/; Domain=/i.test(cookie));
    assert.equal((await send('/admin/bookings/', 'GET', { ...spoof, Cookie: cookie.split(';')[0] })).status, 200);
    if (process.env.HOSTINGER_BOOKING_PAYMENT_REHEARSAL === '1') {
      const { createConnection } = require('mysql2/promise');
      const database = await createConnection({ host: '127.0.0.1', user: process.env.BOOKING_DB_USER,
        database: process.env.BOOKING_DB_NAME, password: process.env.BOOKING_DB_PASSWORD });
      try {
        const [[{ reference }]] = await database.execute('SELECT reference FROM booking_requests WHERE request_key=?',
          ['hostinger-payment-rehearsal-full']);
        const staffHeaders = { ...spoof, Cookie: cookie.split(';')[0] };
        assert.equal((await send('/admin/bookings/?changes=all', 'GET')).status, 401);
        const queue = await send('/admin/bookings/?changes=all', 'GET', staffHeaders);
        assert.equal(queue.status, 200);
        assert.match(queue.headers['cache-control'], /no-store/);
        assert.match(queue.text, /Open customer change requests/);
        assert.match(queue.text, /No matching open customer requests/);
        const detail = await send('/admin/bookings/' + reference + '/', 'GET', staffHeaders);
        assert.equal(detail.status, 200);
        assert.match(detail.text, /Private simulation/);
        assert.match(detail.text, /Record transaction/);
        const policies = await send('/admin/suppliers/', 'GET', staffHeaders);
        assert.equal(policies.status, 200);
        assert.match(policies.text, /approve-payment-policy/);
        assert.equal((await send('/admin/commercial/', 'GET')).status, 401);
        const commercial = await send('/admin/commercial/?q=airport%3Ahurghada', 'GET', staffHeaders);
        assert.equal(commercial.status, 200);
        assert.match(commercial.headers['cache-control'], /no-store/);
        assert.match(commercial.text, /Commercial readiness/);
        assert.match(commercial.text, /PRIVATE SIMULATION/);
        assert.match(commercial.text, /Private simulation only; verified commercial evidence required/);
        assert.match(commercial.text, /airport:hurghada/);
        assert.match(commercial.text, /No active assignments/);
        assert.equal((await send('/admin/commercial/', 'POST', { ...staffHeaders, Origin: origin })).status, 405);
        // Only the isolated synthetic payment profile can manage existing commercial rehearsal slots.
        const [[baseline]] = await database.query("SELECT (SELECT COUNT(*) FROM admin_availability_days) AS days,(SELECT COUNT(*) FROM admin_availability_audit) AS audits,(SELECT COUNT(*) FROM booking_requests) AS bookings,(SELECT COUNT(*) FROM booking_manual_payment_events) AS payment_events");
        const future = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
        const unseeded = new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10);
        const day = ['11809', 'shared', future];
        await database.execute("INSERT INTO admin_availability_days (product_id,booking_mode,travel_date,blocked,revision) VALUES (?,?,?,0,1)", day);
        await database.execute("INSERT INTO admin_availability_departures (product_id,booking_mode,travel_date,departure,capacity,minimum_party,cutoff_hours) VALUES (?,?,?,'09:00',6,1,24)", day);
        await database.execute("INSERT INTO admin_availability_audit (product_id,booking_mode,travel_date,revision,operator_id,occurred_at,change_data) VALUES (?,?,?,1,'synthetic-commercial-fixture',UTC_TIMESTAMP(3),?)",
          [...day, JSON.stringify({ action: 'capacity', source: 'REHEARSAL-COMMERCIAL-CI', departure: '09:00' })]);
        const calendar = '/admin/availability/?view=day&product=11809&mode=shared&date=' + future;
        assert.equal((await send(calendar, 'GET')).status, 401);
        const view = await send(calendar, 'GET', staffHeaders);
        assert.equal(view.status, 200);
        assert.match(view.text, /PRIVATE SIMULATION/);
        assert.match(view.text, /Synthetic configured inventory/);
        assert.match(view.text, /6 available of 6/);
        const csrf = /name="csrf" value="([^"]+)"/.exec(view.text)?.[1];
        assert.ok(csrf);
        const edit = (values, path = calendar, requestOrigin = origin) => {
          const body = new URLSearchParams({ csrf, revision: '1', action: 'capacity', departure: '09:00', capacity: '5',
            minimum_party: '1', cutoff_hours: '24', source: 'REHEARSAL-CALENDAR-CI', ...values }).toString();
          return send(path, 'POST', { ...staffHeaders, Origin: requestOrigin, 'Content-Type': 'application/x-www-form-urlencoded',
            'Content-Length': Buffer.byteLength(body) }, body);
        };
        assert.equal((await edit({ csrf: 'invalid' })).status, 403);
        assert.equal((await edit({}, calendar, 'https://other.example.test')).status, 403);
        assert.equal((await edit({ source: 'Real supplier evidence' })).status, 403);
        assert.equal((await edit({ action: 'manual', departure: '10:00' })).status, 403);
        assert.equal((await edit({}, calendar.replace(future, unseeded))).status, 403);
        assert.equal((await edit({ departure: '05:00' }, calendar.replace('11809', '3072').replace('shared', 'private'))).status, 403);
        assert.equal((await edit({})).status, 303);
        assert.equal((await edit({})).status, 409);
        assert.equal((await edit({ action: 'block', revision: '2' })).status, 303);
        const blocked = await send(calendar, 'GET', staffHeaders);
        assert.match(blocked.text, /Blocked/);
        assert.equal((await edit({ action: 'unblock', revision: '3' })).status, 303);
        assert.equal((await edit({ action: 'manual', revision: '4' })).status, 303);
        assert.equal((await edit({ revision: '5', capacity: '6' })).status, 303);
        const [[saved]] = await database.execute("SELECT d.revision,d.blocked,s.capacity FROM admin_availability_days d JOIN admin_availability_departures s USING(product_id,booking_mode,travel_date) WHERE d.product_id=? AND d.booking_mode=? AND d.travel_date=?", day);
        assert.equal(Number(saved.revision), 6);
        assert.equal(Number(saved.blocked), 0);
        assert.equal(Number(saved.capacity), 6);
        const [[counts]] = await database.query("SELECT (SELECT COUNT(*) FROM admin_availability_days) AS days,(SELECT COUNT(*) FROM admin_availability_audit) AS audits,(SELECT COUNT(*) FROM booking_requests) AS bookings,(SELECT COUNT(*) FROM booking_manual_payment_events) AS payment_events");
        assert.equal(Number(counts.days), Number(baseline.days) + 1);
        assert.equal(Number(counts.audits), Number(baseline.audits) + 6);
        assert.equal(Number(counts.bookings), Number(baseline.bookings));
        assert.equal(Number(counts.payment_events), Number(baseline.payment_events));

      } finally {
        await database.end();
      }
    } else {
      assert.equal((await send('/admin/availability/', 'GET', { ...spoof, Cookie: cookie.split(';')[0] })).status, 404);
    }
    // Spoofed client addresses cannot reset the persisted login limit.
    for (let i = 1; i < 8; i++) {
      assert.equal((await send('/admin/bookings/', 'POST',
        { ...browser, 'X-Forwarded-For': '192.0.2.' + (i + 1) }, form)).status, 303);
    }
    assert.equal((await send('/admin/bookings/', 'POST', { ...browser, 'X-Forwarded-For': '192.0.2.99' }, form)).status, 429);
    assert.match(startupLog, /startup: entrypoint loaded/);
    assert.match(startupLog, /startup: configuration accepted, calling listen/);
    assert.match(startupLog, /startup: listener ready/);
    assert.match(startupLog, /startup: first request received/);
    assert.ok(!startupLog.includes(previewPassword), 'startup logs exclude the preview password');
    console.log('Packaged storefront, staff session, shared login limit, bilingual portal and closed APIs passed.');
  } finally {
    child.kill('SIGTERM');
    await done;
  }
}
verify().catch(error => { console.error(error); process.exitCode = 1; });
