'use strict';

console.info('Hostinger private booking startup: entrypoint loaded');
const { assertDatabaseGrants, createBookingServer, listen, readConfig } = require('./runtime.cjs');
const release = require('./release.json');
const config = readConfig(process.env, release.origin);

Object.assign(process.env, {
  ASTRO_NODE_AUTOSTART: 'disabled',
  VH_HOSTINGER_BOOKING_RUNTIME: config.origin.origin,
  BOOKING_ADMIN_ORIGIN: config.origin.origin,
  BOOKING_CUSTOMER_ORIGIN: config.origin.origin,
  BOOKING_SITE_ORIGIN: '',
  VH_PRIVATE_STAGING: '0',
  BOOKING_PRIVATE_REHEARSAL_ENABLED: '0',
  BOOKING_PRIVATE_LIVEABOARD_ENABLED: '0',
  BOOKING_SYNTHETIC_PAYMENTS_ENABLED: '0',
  BOOKING_MANUAL_PAYMENTS_ENABLED: '0',
  BOOKING_FLEXIBLE_PAYMENT_TERMS: '0',
  BOOKING_MANUAL_PAYMENT_REHEARSAL: '0',
  ...(config.paymentRehearsal && { BOOKING_SUPPLIERS_ENABLED: '1' }),
  VH_HOSTINGER_PAYMENT_REHEARSAL: config.paymentRehearsal ? '1' : '0'
});

let ready;
function loadHandler() {
  if (ready) return ready;
  let stage = 'database driver import';
  ready = (async () => {
    const { createConnection } = require('mysql2/promise');
    stage = 'database connection';
    const connection = await createConnection({
      host: '127.0.0.1', port: 3306, user: config.user, password: config.dbPassword,
      database: config.database, connectTimeout: 2500
    });
    try {
      stage = 'isolated database identity';
      const [rows] = await connection.query('SELECT DATABASE() AS selected, VERSION() AS version, CURRENT_USER() AS account');
      const [grants] = await connection.query('SHOW GRANTS FOR CURRENT_USER()');
      if (rows[0]?.selected !== config.database || !/MariaDB/i.test(rows[0]?.version ?? '')) {
        throw new Error('Unexpected MariaDB schema or engine');
      }
      stage = 'isolated database grants';
      assertDatabaseGrants(grants.map(row => Object.values(row)[0]), config, rows[0].account);
    } finally {
      await connection.end();
    }
    stage = 'Astro handler import';
    const { handler } = await import('./dist/server/entry.mjs');
    return handler;
  })().catch(error => {
    const code = typeof error?.code === 'string' && /^[A-Z0-9_]{1,48}$/.test(error.code) ? ' (' + error.code + ')' : '';
    console.error('Hostinger private booking initialization failed during ' + stage + code);
    ready = undefined;
    throw error;
  });
  return ready;
}

// LiteSpeed requires the first listen call during entrypoint loading.
const server = createBookingServer(config, loadHandler);
server.once('listening', () => console.info('Hostinger private booking startup: listener ready'));
server.prependOnceListener('request', () => console.info('Hostinger private booking startup: first request received'));
console.info('Hostinger private booking startup: configuration accepted, calling listen');
listen(server);
