'use strict';

const { execFileSync } = require('node:child_process');
const { relative, resolve } = require('node:path');
const { httpsOrigin } = require('./runtime.cjs');

const [origin, output, buildRoot] = process.argv.slice(2);
httpsOrigin(origin);
if (!output) throw new Error('Provide the private output directory');
const website = resolve(__dirname, '../..');
const revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: website, encoding: 'utf8' }).trim();
const changes = execFileSync('git', ['status', '--porcelain', '--untracked-files=normal'], { cwd: website, encoding: 'utf8' });
if (changes) throw new Error('Use a clean checkout for the release package');
const dist = resolve(website, buildRoot ?? 'dist');
execFileSync('npm', ['run', 'build:booking-server', '--', '--outDir', dist], {
  cwd: website,
  env: { ...process.env, BOOKING_ADMIN_ORIGIN: origin, BOOKING_CUSTOMER_ORIGIN: origin, VH_PRIVATE_STAGING: '0' },
  stdio: 'inherit'
});
execFileSync('python3', [resolve(__dirname, 'archive.py'), revision, origin, relative(website, dist), resolve(output)], {
  cwd: website, stdio: 'inherit'
});
