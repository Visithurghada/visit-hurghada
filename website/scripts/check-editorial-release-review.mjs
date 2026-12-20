import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { chromium } from 'playwright';
import { editorialReviewCategories } from '../src/i18n/editorial-category-review.ts';
import { getExperiencePreviewPath } from '../src/i18n/experience-preview-routes.ts';
import phaseARoutes from '../src/data/phase-a-routes.json' with { type: 'json' };

const output = process.env.EDITORIAL_RELEASE_REVIEW_DIR;
const products = ['3072', '11714'];
const locales = ['en', 'de'];
const categories = editorialReviewCategories.flatMap(id => locales.map(language => ({
  id, language, path: `/dev/content/${language}/category-${id}/`, category: true
})));
const storefront = [
  ...locales.map(language => ({ id: 'home', language, path: `/${language}/`, template: '#featured-experiences .experience-card' })),
  ...locales.map(language => ({ id: 'transfer-calculator', language, path: phaseARoutes.pages.transfers[language].path, template: '.transfer-checkout form' })),
  { id: 'legacy-luxor', language: 'en', path: '/trip/luxor-day-trip/', template: '.trip-page .booking-card' }
];
const routes = [...storefront, ...categories, ...products.flatMap(id => locales.map(language => ({
  id, language, path: getExperiencePreviewPath(id, language), category: false
})))];
const viewports = [['mobile', 390, 844], ['desktop', 1440, 1000]];
const index = ['# Private storefront and editorial review', '', 'Keep these captures private. Publication decisions are recorded separately.', '',
  '| Localized review route | Mobile | Desktop |', '| --- | --- | --- |'];

const server = spawn('python3', ['-u', '-c', `
import functools, http.server, sys
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=sys.argv[1])
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
print(server.server_address[1])
server.serve_forever()
`, resolve('dist')], { stdio: ['ignore', 'pipe', 'ignore'] });
let browser;
try {
  const lines = createInterface({ input: server.stdout });
  const [port] = await Promise.race([once(lines, 'line'), once(server, 'exit').then(() => { throw new Error('Review server exited'); })]);
  lines.close();
  const origin = `http://127.0.0.1:${port}`;
  browser = await chromium.launch();
  const context = await browser.newContext();
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const page = await context.newPage();
  if (output) await mkdir(output, { recursive: true, mode: 0o700 });
  for (const { id, language, path, category, template } of routes) {
    const captures = [];
    for (const [device, width, height] of viewports) {
      await page.setViewportSize({ width, height });
      assert.equal((await page.goto(origin + path)).status(), 200, path);
      assert.equal(await page.locator('html').getAttribute('lang'), language);
      if (template) {
        assert.ok(await page.locator(template).first().isVisible(), path);
        if (id === 'transfer-calculator') {
          for (const name of ['from', 'to', 'trip', 'vehicle', 'passengers', 'suitcases', 'outbound-date', 'outbound-flight']) {
            assert.equal(await page.locator(`[name="${name}"]`).count(), 1, path);
          }
        }
      } else {
        assert.match(await page.locator('meta[name=robots]').getAttribute('content'), /\bnoindex\b/);
        assert.equal(await page.locator('link[rel=canonical], link[hreflang]').count(), 0, path);
        if (!category) {
          assert.ok(await page.locator('[data-experience-gallery]').isVisible(), path);
          assert.ok(await page.locator('#experience-booking').isVisible(), path);
        }
      }
      assert.equal(await page.getByRole('main').count(), 1, path);
      assert.equal(await page.getByRole('heading', { level: 1 }).count(), 1, path);
      const { brokenImages, overflow } = await page.evaluate(async () => {
        // The gallery's enlarged image is assigned a source only when its dialog opens.
        const images = [...document.images].filter(image => !image.closest('dialog:not([open])'));
        const failures = await Promise.all(images.map(async image => {
          image.loading = 'eager';
          try {
            await image.decode();
            return null;
          } catch {
            return image.currentSrc || image.src;
          }
        }));
        return { brokenImages: failures.filter(Boolean), overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      assert.deepEqual(brokenImages, [], `Broken images on ${device} ${path}`);
      assert.equal(overflow, 0, `Horizontal overflow on ${device} ${path}`);
      if (category) {
        const peer = language === 'en' ? 'de' : 'en';
        const peerPath = `/dev/content/${peer}/category-${id}/`;
        assert.equal(await page.locator('main a[hreflang]').getAttribute('href'), peerPath);
        assert.ok(await page.getByRole('heading', { level: 2 }).count() >= 2);
        if (device === 'desktop') {
          const destinations = await page.locator('main a[href^="/dev/"]').evaluateAll(links =>
            [...new Set(links.map(link => link.getAttribute('href')))]);
          for (const destination of destinations) {
            assert.equal((await context.request.head(origin + destination)).status(), 200, destination);
          }
        }
      }
      if (output) {
        const file = `${id}-${language}-${device}.png`;
        await page.screenshot({ path: join(output, file), fullPage: true, animations: 'disabled' });
        captures.push(`[${device}](${file})`);
      }
      const skip = page.getByRole('link', { name: language === 'de' ? 'Zum Inhalt springen' : 'Skip to content' });
      await page.keyboard.press('Tab');
      assert.ok(await skip.evaluate(link => link === document.activeElement), path);
      await page.keyboard.press('Enter');
      assert.ok(await page.getByRole('main').evaluate(main => main === document.activeElement), path);
      if (!category) {
        const gallery = page.locator('[data-experience-gallery]');
        const trigger = gallery.locator('button[data-gallery-index]').first();
        await trigger.focus();
        await page.keyboard.press('Enter');
        const dialog = gallery.getByRole('dialog');
        const close = dialog.getByRole('button', { name: language === 'de' ? 'Schließen' : 'Close', exact: true });
        assert.ok(await close.evaluate(button => button === document.activeElement), path);

        const activePhoto = dialog.locator('[data-gallery-active]');
        const description = await activePhoto.getAttribute('alt');
        assert.ok(description, path);
        const position = await dialog.locator('[data-gallery-counter]').textContent();
        assert.match(position, /^1 \/ [1-9]\d*$/, path);
        assert.equal(await dialog.getByRole('status').textContent(), `${position}. ${description}`, path);

        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
        await page.waitForFunction(button => button === document.activeElement, await trigger.elementHandle());
      }
    }
    if (output) index.push(`| \`${path}\` | ${captures.join(' | ')} |`);
  }
  // The protected products currently have one usable photo each. Add a second
  // slide in the browser fixture without changing editorial metadata or media.
  const secondDescription = 'Synthetic second gallery photo';
  await page.addInitScript(description => {
    const observer = new MutationObserver(() => {
      const gallery = document.querySelector('[data-experience-gallery]');
      if (!gallery) return;
      observer.disconnect();
      for (const key of ['images', 'fullscreenImages', 'altTexts']) {
        const [first] = JSON.parse(gallery.dataset[key]);
        gallery.dataset[key] = JSON.stringify([first, key === 'altTexts' ? description : first]);
      }
    });
    observer.observe(document, { childList: true, subtree: true });
  }, secondDescription);
  await page.goto(origin + getExperiencePreviewPath('3072', 'en'));
  await page.locator('[data-experience-gallery] button[data-gallery-index]').first().press('Enter');
  const dialog = page.getByRole('dialog', { name: 'View all photos' });
  await dialog.waitFor();
  await page.keyboard.press('ArrowRight');
  assert.equal(await dialog.getByRole('status').textContent(), `2 / 2. ${secondDescription}`);
  assert.equal(await dialog.locator('[data-gallery-active]').getAttribute('alt'), secondDescription);
  if (output) await writeFile(join(output, 'index.md'), `${index.join('\n')}\n`, { mode: 0o600 });
  console.log(`Editorial review passed ${routes.length} localized routes and ${routes.length * viewports.length} viewport checks.`);
} finally {
  await browser?.close();
  if (server.exitCode === null) server.kill();
}
