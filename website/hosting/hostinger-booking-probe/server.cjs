'use strict';

const { createHash, timingSafeEqual } = require('node:crypto');
const { createServer } = require('node:http');
const { createConnection } = require('mysql2/promise');

const temporaryOrigin = /^https:\/\/[a-z0-9][a-z0-9-]*\.hostingersite\.com$/;
const isolatedName = /^(?:[a-zA-Z0-9]+_)?vhbookingtest$/;
const digest = value => createHash('sha256').update(value).digest();

function readConfig(env) {
  const {
    PORT, VH_PROBE_ORIGIN, VH_PROBE_PASSWORD, VH_PROBE_DB_HOST, VH_PROBE_DB_NAME, VH_PROBE_DB_USER, VH_PROBE_DB_PASSWORD
  } = env;
  const port = Number(PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Managed PORT is required');

  const authorization = /^[a-f0-9]{48}$/.test(VH_PROBE_PASSWORD ?? '')
    ? digest('Basic ' + Buffer.from('probe:' + VH_PROBE_PASSWORD, 'ascii').toString('base64'))
    : null;
  const database = [VH_PROBE_DB_NAME, VH_PROBE_DB_USER].every(value => isolatedName.test(value ?? ''))
    && Boolean(VH_PROBE_DB_PASSWORD && /^(localhost|127\.0\.0\.1)$/.test(VH_PROBE_DB_HOST ?? ''))
    ? {
      host: VH_PROBE_DB_HOST, port: 3306, database: VH_PROBE_DB_NAME, user: VH_PROBE_DB_USER, password: VH_PROBE_DB_PASSWORD,
      connectTimeout: 2500, multipleStatements: false
    }
    : null;
  const expectedHost = temporaryOrigin.test(VH_PROBE_ORIGIN ?? '') ? new URL(VH_PROBE_ORIGIN).host : null;
  return { port, authorization, database, expectedHost };
}

function grantsMatchDatabase(grants, database) {
  let hasDatabaseGrant = false;
  for (const grant of grants) {
    const match = /^GRANT (.+) ON (\S+) TO /i.exec(grant);
    if (!match || /\bWITH GRANT OPTION\b/i.test(grant)) return false;
    const [, privileges, scope] = match;
    if (privileges.toUpperCase() === 'USAGE' && scope === '*.*') continue;
    // In database-level grants an unescaped underscore can match other schemas.
    if (scope !== '`' + database.replaceAll('_', '\\_') + '`.*') return false;
    hasDatabaseGrant = true;
  }
  return hasDatabaseGrant;
}

async function databaseCheck(database) {
  const connection = await createConnection(database);
  try {
    await connection.query({ sql: 'SET SESSION time_zone = ?', timeout: 2500 }, ['+00:00']);
    const [[info]] = await connection.query({
      sql: 'SELECT DATABASE() AS db, VERSION() AS version, @@session.time_zone AS zone', timeout: 2500
    });
    if (info.db !== database.database) throw new Error('Database identity differs');
    const [grants] = await connection.query({ sql: 'SHOW GRANTS FOR CURRENT_USER()', timeout: 2500 });
    const [engines] = await connection.query({ sql: 'SHOW ENGINES', timeout: 2500 });
    const engine = engines.find(row => row.Engine === 'InnoDB');
    return {
      reachable: true, mariadb: /mariadb/i.test(info.version),
      version: /^(?:5\.5\.5-)?(\d+\.\d+\.\d+)/.exec(info.version)?.[1] ?? null,
      utcSession: info.zone === '+00:00', transactionalInnoDB: engine?.Transactions === 'YES',
      databaseScopedGrants: grantsMatchDatabase(grants.flatMap(Object.values), info.db)
    };
  } finally {
    connection.destroy();
  }
}

function reply(request, response, status, body) {
  const headers = body === undefined ? undefined : { 'Content-Type': 'application/json; charset=utf-8' };
  response.writeHead(status, headers);
  response.end(request.method === 'HEAD' || body === undefined ? undefined : JSON.stringify(body));
}

// The ingress report is diagnostic only. Request headers never establish authentication or TLS trust.
function inspectIngress(headers, expectedHost) {
  const claimedSources = [headers.forwarded, headers['x-forwarded-for'], headers['x-real-ip']];
  return {
    hostMatches: headers.host === expectedHost,
    httpsForwarded: headers['x-forwarded-proto'] === 'https',
    forwardedHostMatches: headers['x-forwarded-host'] === undefined || headers['x-forwarded-host'] === expectedHost,
    forwardedPortMatches: headers['x-forwarded-port'] === undefined || headers['x-forwarded-port'] === '443',
    clientMarkerSeen: claimedSources.some(value => String(value ?? '').includes('203.0.113.254')),
    forwardedMarkerSeen: String(headers.forwarded ?? '').includes('spoof.invalid')
  };
}

function createProbe(config) {
  return createServer(async (request, response) => {
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('Vary', 'Authorization');
    response.setHeader('X-Robots-Tag', 'noindex, nofollow');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    if (!config.authorization || !timingSafeEqual(config.authorization, digest(request.headers.authorization ?? ''))) {
      response.setHeader('WWW-Authenticate', 'Basic realm="Visit Hurghada hosting test", charset="UTF-8"');
      reply(request, response, 401);
      return;
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.setHeader('Allow', 'GET, HEAD');
      reply(request, response, 405);
      return;
    }
    if (request.url === '/') {
      reply(request, response, 200, { probe: 'visit-hurghada-hosting', node: process.versions.node,
        databaseConfigured: config.database !== null });
      return;
    }
    if (request.url === '/_probe/ingress') {
      if (!config.expectedHost) {
        reply(request, response, 503, { reason: 'temporary-origin-configuration-required' });
      } else {
        reply(request, response, 200, inspectIngress(request.headers, config.expectedHost));
      }
      return;
    }
    if (request.url !== '/_probe/database') {
      reply(request, response, 404);
      return;
    }
    if (!config.database) {
      reply(request, response, 503, { reason: 'isolated-database-configuration-required' });
      return;
    }
    try {
      reply(request, response, 200, await databaseCheck(config.database));
    } catch {
      reply(request, response, 503, { reason: 'database-check-failed' });
    }
  });
}

if (require.main === module) {
  const config = readConfig(process.env);
  createProbe(config).listen(config.port);
}

module.exports = { createProbe, grantsMatchDatabase, readConfig };
