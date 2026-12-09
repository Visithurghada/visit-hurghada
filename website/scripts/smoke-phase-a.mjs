import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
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
  const overlay = join(scratch, 'overlay');
  const overlayModel = JSON.parse(execFileSync('python3', ['scripts/audit-phase-a.py', '--build', 'dist-phase-a', '--model-overlay', overlay],
    { encoding: 'utf8' }).trim().split('\n').at(-1));
  assert.equal(overlayModel.authorized, false);
  const candidatePaths = [...overlayModel.pages, ...overlayModel.assets];
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost', '-keyout', key, '-out', cert], { stdio: 'ignore' });
  server = spawn('python3', ['-u', '-c', `
import csv, functools, html, http.server, io, json, ssl, sys
from pathlib import Path
from urllib.parse import urlsplit
modefile = Path(sys.argv[4])
eligible = set(json.loads(sys.argv[5]))
with open(sys.argv[7], newline='') as source:
    observed = sorted({row['Original URL'] for row in csv.DictReader(source) if row['WordPress HTTP'] == '200'})
wp_sitemap = ('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ''.join('<url><loc>' + html.escape(url) + '</loc></url>' for url in observed) + '</urlset>').encode()
class Review(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass
    def send_head(self):
        mode = modefile.read_text() if modefile.exists() else 'static'
        path = urlsplit(self.path).path
        self.private_review = mode == 'static'
        self.wordpress_noindex = False
        if mode == 'overlay' and path in eligible:
            self.directory = sys.argv[6]
            return super().send_head()
        if mode == 'rollback' or mode == 'overlay' and path not in eligible:
            self.send_response(200)
            self.wordpress_noindex = path == '/wp-admin/'
            if path == '/sitemap.xml':
                self.send_header('Content-Type', 'application/xml')
                content = wp_sitemap
            else:
                self.send_header('Content-Type', 'text/plain; charset=utf-8')
                content = b'User-agent: *\\nDisallow: /wp-admin/\\n' if path == '/robots.txt' else ('WordPress origin fixture: ' + self.path).encode()
            self.send_header('Content-Length', str(len(content)))
            self.end_headers()
            return io.BytesIO(content)
        return super().send_head()
    def end_headers(self):
        if getattr(self, 'private_review', True) or getattr(self, 'wordpress_noindex', False):
            self.send_header('X-Robots-Tag', 'noindex, nofollow')
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Review, directory=sys.argv[1]))
tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
tls.load_cert_chain(sys.argv[2], sys.argv[3])
server.socket = tls.wrap_socket(server.socket, server_side=True)
print(server.server_address[1])
server.serve_forever()
`, resolve('dist-phase-a'), cert, key, routing, JSON.stringify(candidatePaths), overlay,
    resolve('docs/engineering/wordpress-migration-matrix.csv')], { stdio: ['ignore', 'pipe', 'inherit'] });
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
      assert.equal(await page.locator('header .logo img').getAttribute('alt'), 'Visit Hurghada');
      const metrics = await page.evaluate(async () => {
        const images = Array.from(document.images);
        await Promise.all(images.map(image => { image.loading = 'eager'; return image.decode().catch(() => undefined); }));
        return { count: images.length, failed: images.filter(image => !image.naturalWidth).length,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          interactive: Math.round(performance.getEntriesByType('navigation')[0].domInteractive) };
      });
      assert.equal(metrics.failed, 0, id);
      assert.equal(metrics.overflow, 0, id);
      if (id === 'root' || id.startsWith('home-')) {
        assert.ok(await page.locator('[data-hero-image]').evaluate(image => {
          const frame = image.closest('section').getBoundingClientRect();
          const photo = image.getBoundingClientRect();
          return photo.x === frame.x && photo.y === frame.y && photo.width === frame.width &&
            photo.height === frame.height && getComputedStyle(image).objectFit === 'cover';
        }), `Hero should fill its frame on ${device} ${route}`);
        assert.equal(await page.locator('.hero-content p').textContent(), language === 'de'
          ? 'Dein Tor zu unvergesslichen Erlebnissen am Roten Meer.'
          : 'Your gateway to unforgettable Red Sea experiences.', route);
        assert.equal(await page.getByRole('searchbox').getAttribute('placeholder'), language === 'de'
          ? 'Was möchtest du erleben?' : 'What would you like to experience?', route);
        assert.deepEqual(await page.locator('header nav a').evaluateAll(links =>
          links.map(link => link.getAttribute('href'))), [manifest.pages.transfers[language].path], route);
        assert.equal(await page.locator('#experiences .category').count(), 6, route);
        assert.deepEqual(await page.locator('#experiences a.category').evaluateAll(cards =>
          cards.map(card => card.getAttribute('href'))), [manifest.pages.transfers[language].path], route);
        assert.equal(await page.locator('#featured-experiences').count(), 0, route);
      }
      if (output) await page.screenshot({ path: join(output, `${device}-${id}.png`), fullPage: true, animations: 'disabled' });
      const skip = page.getByRole('link', { name: language === 'de' ? 'Zum Inhalt springen' : 'Skip to content' });
      await page.keyboard.press('Tab');
      assert.ok(await skip.evaluate(link => link === document.activeElement));
      await page.keyboard.press('Enter');
      assert.ok(await page.locator('main').evaluate(main => main === document.activeElement));
      if (id === 'root' || id.startsWith('home-')) {
        const search = page.getByRole('searchbox');
        await search.fill('Transfers');
        await search.press('Enter');
        assert.equal(await page.locator('#experiences .category:visible').count(), 1, route);
        assert.equal(await page.locator('#experiences .category:visible').getAttribute('href'), manifest.pages.transfers[language].path);
        assert.equal(new URL(page.url()).pathname, route);
        await search.fill('');
        assert.equal(await page.locator('#experiences .category:visible').count(), 6, route);
      }
      report.push(`| ${device} ${route} | [${device}-${id}](${device}-${id}.png) | ${metrics.interactive}ms | ${metrics.count} passed |`);
    }
  }
  await writeFile(routing, 'rollback');
  const wordpressRobots = await (await context.request.get(origin + '/robots.txt')).text();
  const wordpressSitemap = await (await context.request.get(origin + '/sitemap.xml')).text();
  assert.equal((wordpressSitemap.match(/<loc>/g) ?? []).length, 62);
  await writeFile(routing, 'overlay');
  for (const pair of Object.values(manifest.pages)) {
    for (const [language, entry] of Object.entries(pair)) {
      const response = await page.goto(origin + entry.path);
      assert.equal(response.status(), 200);
      assert.equal(response.headers()['x-robots-tag'], undefined);
      assert.equal((await context.request.head(origin + entry.path)).headers()['x-robots-tag'], undefined);
      assert.equal(await page.locator('meta[name=robots]').count(), 0);
      assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), `https://visit-hurghada.de${entry.path}`);
      const alternate = language === 'en' ? 'de' : 'en';
      assert.equal(await page.locator(`link[hreflang=${alternate}]`).getAttribute('href'), `https://visit-hurghada.de${pair[alternate].path}`);
      const assets = await page.locator('img[src]').evaluateAll(images => images.map(image => image.getAttribute('src')));
      for (const asset of assets) {
        assert.ok(asset.startsWith(overlayModel.assetNamespace));
        assert.equal((await context.request.get(origin + asset)).status(), 200);
      }
      if (entry.path === manifest.pages.home[language].path) {
        await page.locator('[data-query="Transfers"]').click();
        assert.equal(await page.locator('#experiences .category:visible').count(), 1, entry.path);
      }
    }
  }
  assert.equal(await (await context.request.get(origin + '/robots.txt')).text(), wordpressRobots);
  assert.equal(await (await context.request.get(origin + '/sitemap.xml')).text(), wordpressSitemap);
  assert.equal((await context.request.get(origin + '/wp-admin/')).headers()['x-robots-tag'], 'noindex, nofollow');
  for (const route of ['/', '/trip/luxor-day-trip/?source=fixture', '/destination/', '/images/wordpress-only.jpg', '/_astro/wordpress-only.css', `${overlayModel.assetNamespace}unknown.css`]) {
    assert.equal(await (await context.request.get(origin + route)).text(), `WordPress origin fixture: ${route}`);
  }
  await writeFile(routing, 'rollback');
  assert.equal(await (await context.request.get(origin + '/en/')).text(), 'WordPress origin fixture: /en/');
  report.push('', 'The overlay fixture served localized canonicals and reciprocal alternates without carrying over the review noindex header. The WordPress robots file, 62-entry sitemap, old paths and existing response controls were preserved. Disabling the overlay returned the selected path to the WordPress fixture.');
  if (output) await writeFile(join(output, 'index.md'), report.join('\n') + '\n', { mode: 0o600 });
  console.log('Phase A HTTPS review passed 14 viewport checks, keyboard focus, protected 404s and inactive booking routes.');
} finally {
  await browser?.close();
  if (server && server.exitCode === null) server.kill();
  await rm(scratch, { recursive: true, force: true });
}
