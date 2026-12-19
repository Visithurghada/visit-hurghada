'use strict';

const { createConnection } = require('mysql2/promise');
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
  BOOKING_FLEXIBLE_PAYMENT_TERMS: '0'
});

let ready;
function loadHandler() {
  ready ??= (async () => {
    const connection = await createConnection({
      host: '127.0.0.1', port: 3306, user: config.user, password: config.dbPassword,
      database: config.database, connectTimeout: 2500
    });
    try {
      const [rows] = await connection.query('SELECT DATABASE() AS selected, VERSION() AS version');
      const [grants] = await connection.query('SHOW GRANTS FOR CURRENT_USER()');
      if (rows[0]?.selected !== config.database || !/MariaDB/i.test(rows[0]?.version ?? '')) {
        throw new Error('Unexpected MariaDB schema or engine');
      }
      assertDatabaseGrants(grants.map(row => Object.values(row)[0]), config);
    } finally {
      await connection.end();
    }
    const { handler } = await import('./dist/server/entry.mjs');
    return handler;
  })().catch(error => {
    console.error('Hostinger private booking initialization failed');
    ready = undefined;
    throw error;
  });
  return ready;
}

// LiteSpeed requires the first listen call during entrypoint loading.
listen(createBookingServer(config, loadHandler));
