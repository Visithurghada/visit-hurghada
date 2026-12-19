'use strict';

const { createHash, timingSafeEqual } = require('node:crypto');
const { createServer } = require('node:http');

const temporaryOrigin = /^https:\/\/[a-z0-9][a-z0-9-]*\.hostingersite\.com$/;
const customProbeOrigin = 'https://booking-probe-test.visit-hurghada.de';
const temporarySchema = /^(?:[a-zA-Z0-9]+_)?vhbookingtest$/;
const customSchema = /^(?:[a-zA-Z0-9]+_)?vhbookingctest$/;
const digest = value => createHash('sha256').update(value).digest();

function readConfig(env) {
  const {
    VH_PROBE_ORIGIN, VH_PROBE_PASSWORD, VH_PROBE_DB_HOST, VH_PROBE_DB_NAME, VH_PROBE_DB_USER, VH_PROBE_DB_PASSWORD
  } = env;
  const authorization = /^[a-f0-9]{48}$/.test(VH_PROBE_PASSWORD ?? '')
    ? digest('Basic ' + Buffer.from('probe:' + VH_PROBE_PASSWORD, 'ascii').toString('base64'))
    : null;
  const customOrigin = VH_PROBE_ORIGIN === customProbeOrigin;
  const allowedOrigin = customOrigin || temporaryOrigin.test(VH_PROBE_ORIGIN ?? '');
  const expectedHost = allowedOrigin ? new URL(VH_PROBE_ORIGIN).host : null;
  const allowedIdentity = customOrigin ? customSchema : temporarySchema;
  const database = expectedHost && allowedIdentity.test(VH_PROBE_DB_NAME ?? '') && VH_PROBE_DB_USER === VH_PROBE_DB_NAME
    && Boolean(VH_PROBE_DB_PASSWORD && /^(localhost|127\.0\.0\.1)$/.test(VH_PROBE_DB_HOST ?? ''))
    ? {
      host: VH_PROBE_DB_HOST, port: 3306, database: VH_PROBE_DB_NAME, user: VH_PROBE_DB_USER, password: VH_PROBE_DB_PASSWORD,
      connectTimeout: 2500, multipleStatements: false
    }
    : null;
  return { authorization, database, expectedHost, customOrigin };
}

function grantsMatchDatabase(grants, database, readOnly = false) {
  let hasDatabaseGrant = false;
  for (const grant of grants) {
    const match = /^GRANT (.+) ON (\S+) TO /i.exec(grant);
    if (!match || /\bWITH GRANT OPTION\b/i.test(grant)) return false;
    const [, privileges, scope] = match;
    if (privileges.toUpperCase() === 'USAGE' && scope === '*.*') continue;
    if (readOnly && privileges.toUpperCase() !== 'SELECT') return false;
    // In database-level grants an unescaped underscore can match other schemas.
    if (scope !== '`' + database.replaceAll('_', '\\_') + '`.*') return false;
    hasDatabaseGrant = true;
  }
  return hasDatabaseGrant;
}

// Never serialize driver messages, SQL, connection options, identities or grant text.
const safeDriverCodes = new Map([
  ['ER_ACCESS_DENIED_ERROR', 'ACCESS_DENIED'],
  ['ER_DBACCESS_DENIED_ERROR', 'ACCESS_DENIED'],
  ['ER_BAD_DB_ERROR', 'DATABASE_NOT_FOUND'],
  ['ECONNREFUSED', 'CONNECTION_REFUSED'],
  ['ETIMEDOUT', 'TIMEOUT'],
  ['PROTOCOL_SEQUENCE_TIMEOUT', 'TIMEOUT'],
  ['PROTOCOL_CONNECTION_LOST', 'CONNECTION_LOST'],
  ['ECONNRESET', 'CONNECTION_LOST'],
  ['ER_SPECIFIC_ACCESS_DENIED_ERROR', 'ACCESS_DENIED'],
  ['ER_TABLEACCESS_DENIED_ERROR', 'ACCESS_DENIED']
]);
class DatabaseDiagnostic extends Error {
  constructor(step, code) {
    super('database-check-failed');
    this.step = step;
    this.code = code;
  }
}
async function databaseCheck(database, readOnly, connect) {
  let step = 'connection';
  let connection;
  try {
    connection = await connect(database);
    step = 'session';
    await connection.query({ sql: 'SET SESSION time_zone = ?', timeout: 2500 }, ['+00:00']);
    step = 'identity';
    const [[info]] = await connection.query({
      sql: 'SELECT DATABASE() AS db, VERSION() AS version, @@session.time_zone AS zone', timeout: 2500
    });
    if (info.db !== database.database) throw new DatabaseDiagnostic(step, 'IDENTITY_MISMATCH');
    step = 'grants';
    const [grants] = await connection.query({ sql: 'SHOW GRANTS FOR CURRENT_USER()', timeout: 2500 });
    const databaseScopedGrants = grantsMatchDatabase(grants.flatMap(Object.values), info.db, readOnly);
    if (readOnly && !databaseScopedGrants) throw new DatabaseDiagnostic(step, 'GRANT_SCOPE_MISMATCH');
    step = 'engine';
    const [engines] = await connection.query({ sql: 'SHOW ENGINES', timeout: 2500 });
    const engine = engines.find(row => row.Engine === 'InnoDB');
    return {
      reachable: true, mariadb: /mariadb/i.test(info.version),
      version: /^(?:5\.5\.5-)?(\d+\.\d+\.\d+)/.exec(info.version)?.[1] ?? null,
      utcSession: info.zone === '+00:00', transactionalInnoDB: engine?.Transactions === 'YES',
      databaseScopedGrants
    };
  } catch (error) {
    if (error instanceof DatabaseDiagnostic) throw error;
    const code = safeDriverCodes.get(error?.code) ?? 'CHECK_FAILED';
    throw new DatabaseDiagnostic(step, code);
  } finally {
    connection?.destroy();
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

function createProbe(config, connect = database => require('mysql2/promise').createConnection(database)) {
  return createServer(async (request, response) => {
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('Vary', 'Authorization, Accept-Encoding');
    response.setHeader('X-Robots-Tag', 'noindex, nofollow');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    if (!config.authorization || !timingSafeEqual(config.authorization, digest(request.headers.authorization ?? ''))) {
      response.setHeader('WWW-Authenticate', 'Basic realm="Visit Hurghada hosting test", charset="UTF-8"');
      reply(request, response, 401);
      return;
    }
    // Match the request authority to the configured HTTPS origin. Forwarded host, scheme,
    // port and addresses never alter the authority or establish identity.
    if (!config.expectedHost || request.headers.host !== config.expectedHost) {
      reply(request, response, 421, { reason: 'unexpected-probe-authority' });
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
      const evidence = config.customOrigin
        ? { hostMatches: true, forwardingPolicy: 'ignore-untrusted', clientIdentity: 'unavailable' }
        : inspectIngress(request.headers, config.expectedHost);
      reply(request, response, 200, evidence);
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
      reply(request, response, 200, await databaseCheck(config.database, config.customOrigin, connect));
    } catch (error) {
      const diagnostic = error instanceof DatabaseDiagnostic ? error : new DatabaseDiagnostic('internal', 'CHECK_FAILED');
      reply(request, response, 503, { reason: 'database-check-failed', step: diagnostic.step, code: diagnostic.code });
    }
  });
}

module.exports = { createProbe, grantsMatchDatabase, readConfig };
