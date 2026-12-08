import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

import developmentRoutes
  from '../integrations/development-routes.mjs';

const expected = [
  ['/dev/content/[lang]/[page]', 'content/[lang]/[page].astro'],
  ['/dev/transfers-[lang]', 'transfers-[lang].astro'],
  ['/dev/consent-[lang]', 'consent-[lang].astro'],
  ['/dev/currency-consent/[test]', 'currency-consent/[test].astro'],
  ['/dev/experiences/[audit]', 'experiences/[audit]/index.astro'],
  ['/dev/experiences/cards/[lang]', 'experiences/cards/[lang].astro'],
  ['/dev/experiences/preview/[lang]/[slug]', 'experiences/preview/[lang]/[slug].astro'],
  ['/dev/external-services/[test]', 'external-services/[test].astro'],
  ['/dev/legal-[lang]', 'legal-[lang].astro'],
  ['/dev/legal/[directory]', 'legal/[directory].astro'],
  ['/dev/legal/[lang]/[document]', 'legal/[lang]/[document].astro']
].map(([pattern, file]) => ({
  pattern,
  entrypoint: `./src/development-pages/dev/${file}`,
  prerender: true
}));

const sortRoutes = routes =>
  [...routes].sort((a, b) =>
    a.pattern.localeCompare(b.pattern)
  );

for (const command of [
  'dev',
  'build',
  'preview',
  'sync',
  undefined
]) {
  test(`Development route integration: ${String(command)}`, async () => {
    const integration = developmentRoutes();

    assert.equal(
      integration.name,
      'visit-hurghada-development-routes'
    );

    const hook = integration.hooks['astro:config:setup'];

    assert.equal(typeof hook, 'function');

    const routes = [];

    await hook({
      command,
      injectRoute(route) {
        routes.push(route);
      },
      logger: {
        info() {},
        warn() {},
        error() {},
        debug() {}
      }
    });

    assert.equal(
      existsSync('src/pages/dev'),
      false,
      'Development routes must not use automatic page discovery'
    );

    if (command === 'dev') {
      assert.equal(routes.length, expected.length);

      assert.deepEqual(
        sortRoutes(routes),
        sortRoutes(expected)
      );

      assert.equal(
        new Set(routes.map(route => route.pattern)).size,
        expected.length
      );

      assert.equal(
        new Set(routes.map(route => route.entrypoint)).size,
        expected.length
      );

      for (const route of routes) {
        assert.ok(
          existsSync(route.entrypoint),
          route.entrypoint
        );
      }
    } else {
      assert.deepEqual(routes, []);
    }
  });
}

test('Private review build includes editorial and experience previews', async () => {
  const routes = [];
  await developmentRoutes({ editorialReview: true }).hooks['astro:config:setup']({
    command: 'build',
    injectRoute(route) { routes.push(route); },
    logger: { info() {} }
  });
  assert.deepEqual(routes, [expected[0], expected.find(route => route.pattern === "/dev/experiences/preview/[lang]/[slug]")]);
});

test("the private staging build exposes only owner review routes", async () => {
  const routes = [];
  await developmentRoutes({ privateStaging: true }).hooks["astro:config:setup"]({
    command: "build",
    injectRoute: route => routes.push(route.pattern),
    logger: { info() {} }
  });
  assert.deepEqual(routes, [
    "/dev/content/[lang]/[page]",
    "/dev/transfers-[lang]",
    "/dev/experiences/preview/[lang]/[slug]"
  ]);
});
