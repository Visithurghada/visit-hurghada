import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { chromium } from 'playwright';
import manifest from '../src/data/phase-a-routes.json' with { type: 'json' };

const output = process.env.PHASE_A_REVIEW_DIR;
const scratch = await mkdtemp(join(tmpdir(), 'vh-phase-a-'));
let browser;
let server;
try {
  const key = join(scratch, 'key.pem');
  const cert = join(scratch, 'cert.pem');
  const routing = join(scratch, 'routing-mode');
  const candidatePaths = Object.values(manifest.pages).flatMap(pair => [pair.en.path, pair.de.path]);
  for (const directory of ['images', '_astro']) {
    const assets = await readdir(join('dist-phase-a', directory), { recursive: true, withFileTypes: true });
    for (const asset of assets) {
      if (asset.isFile()) candidatePaths.push('/' + join(asset.parentPath, asset.name).slice('dist-phase-a/'.length));
    }
  }
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost', '-keyout', key, '-out', cert], { stdio: 'ignore' });
  server = spawn('python3', ['-u', '-c', `
import functools, http.server, json, ssl, sys
from pathlib import Path
from urllib.parse import urlsplit
modefile = Path(sys.argv[4])
eligible = set(json.loads(sys.argv[5]))
class Review(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        mode = modefile.read_text() if modefile.exists() else 'static'
        path = urlsplit(self.path).path
        if mode == 'rollback' or mode == 'overlay' and path not in eligible:
            self.send_response(200)
            self.send_header('Content-Type', 'text/plain; charset=utf-8')
            self.end_headers()
            self.wfile.write(('WordPress origin fixture: ' + self.path).encode())
            return
        super().do_GET()
    def end_headers(self):
        self.send_header('X-Robots-Tag', 'noindex, nofollow')
        super().end_headers()
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Review, directory=sys.argv[1]))
tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
tls.load_cert_chain(sys.argv[2], sys.argv[3])
server.socket = tls.wrap_socket(server.socket, server_side=True)
print(server.server_address[1])
server.serve_forever()
`, resolve('dist-phase-a'), cert, key, routing, JSON.stringify(candidatePaths)], { stdio: ['ignore', 'pipe', 'ignore'] });
  const lines = createInterface({ input: server.stdout });
  const [port] = await Promise.race([once(lines, 'line'), once(server, 'exit').then(() => { throw new Error('Review HTTPS server exited'); })]);
  lines.close();
  const origin = `https://localhost:${port}`;
  browser = await chromium.launch();
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const page = await context.newPage();
  for (const route of ['/trip/luxor-day-trip/', '/destination/', '/en/checkout/', '/de/checkout/',
    '/en/manage-booking/', '/de/buchung-verwalten/', '/admin/bookings/', '/dev/content/en/index/',
    '/en/tours/orange-bay-island/', '/api/booking-requests', '/api/synthetic-payment-events', '/missing/']) {
    assert.equal((await context.request.get(origin + route)).status(), 404, route);
  }
  assert.match(await (await context.request.get(origin + '/robots.txt')).text(), /Disallow: \//);
  assert.equal((await context.request.post(origin + '/api/booking-requests')).ok(), false);
  const views = [['root', '/', 'en'], ...Object.entries(manifest.pages).flatMap(([kind, pair]) =>
    Object.entries(pair).map(([lang, entry]) => [`${kind}-${lang}`, entry.path, lang]))];
  const report = ['# Phase A private review', '', 'Local HTTPS with a fixture certificate. Timing is local Chromium observation only.', '',
    '| View | Capture | DOM interactive | Image loads |', '| --- | --- | --- | --- |'];
  if (output) await mkdir(output, { recursive: true, mode: 0o700 });
  for (const [device, width, height] of [['mobile', 390, 844], ['desktop', 1440, 1000]]) {
    await page.setViewportSize({ width, height });
    for (const [id, route, language] of views) {
      const response = await page.goto(origin + route);
      assert.equal(response.status(), 200, route);
      assert.equal(response.headers()['x-robots-tag'], 'noindex, nofollow');
      assert.equal(await page.locator('html').getAttribute('lang'), language);
      assert.equal(await page.locator('h1').count(), 1);
      assert.equal(await page.locator('form').count(), 0);
      const skip = page.getByRole('link', { name: language === 'de' ? 'Zum Inhalt springen' : 'Skip to content' });
      await page.keyboard.press('Tab');
      assert.ok(await skip.evaluate(link => link === document.activeElement));
      await page.keyboard.press('Enter');
      assert.ok(await page.locator('main').evaluate(main => main === document.activeElement));
      const metrics = await page.evaluate(async () => {
        const images = Array.from(document.images);
        await Promise.all(images.map(image => { image.loading = 'eager'; return image.decode().catch(() => undefined); }));
        return { count: images.length, failed: images.filter(image => !image.naturalWidth).length,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          interactive: Math.round(performance.getEntriesByType('navigation')[0].domInteractive) };
      });
      assert.equal(metrics.failed, 0, id);
      assert.equal(metrics.overflow, 0, id);
      await page.goto(origin + route);
      if (output) await page.screenshot({ path: join(output, `${device}-${id}.png`), fullPage: true, animations: 'disabled' });
      report.push(`| ${device} ${route} | [${device}-${id}](${device}-${id}.png) | ${metrics.interactive}ms | ${metrics.count} passed |`);
    }
  }
  await writeFile(routing, 'overlay');
  assert.match(await (await context.request.get(origin + '/en/')).text(), /Discover Hurghada/);
  for (const route of ['/', '/trip/luxor-day-trip/?source=fixture', '/destination/', '/sitemap.xml', '/images/wordpress-only.jpg', '/_astro/wordpress-only.css']) {
    assert.equal(await (await context.request.get(origin + route)).text(), `WordPress origin fixture: ${route}`);
  }
  await writeFile(routing, 'rollback');
  assert.equal(await (await context.request.get(origin + '/en/')).text(), 'WordPress origin fixture: /en/');
  report.push('', 'The local routing fixture preserved the WordPress root, historical paths and sitemap during the overlay rehearsal. Disabling the overlay returned the selected path to the WordPress fixture.');
  if (output) await writeFile(join(output, 'index.md'), report.join('\n') + '\n', { mode: 0o600 });
  console.log('Phase A HTTPS review passed 14 viewport checks, keyboard focus, protected 404s and inactive booking routes.');
} finally {
  await browser?.close();
  if (server && server.exitCode === null) server.kill();
  await rm(scratch, { recursive: true, force: true });
}
