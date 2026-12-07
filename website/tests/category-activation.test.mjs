import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import registry from '../src/data/category-registry.json' with { type: 'json' };
import * as categories from '../src/i18n/category-routes.mjs';

const active = {
  contentStatus: 'published',
  publicationApproved: true,
  routeImplemented: true,
  enabled: true
};

test('all publication gate combinations for every localized category', () => {
  for (const id of categories.getCategoryIds()) {
    for (const language of registry.supportedLanguages) {
      const pathname = registry.categories[id].localized[language].pathname;
      for (let mask = 0; mask < 16; mask++) {
        const state = {
          contentStatus: mask & 1 ? 'published' : 'draft',
          publicationApproved: Boolean(mask & 2),
          routeImplemented: Boolean(mask & 4),
          enabled: Boolean(mask & 8)
        };
        assert.equal(categories.canPublishCategory(state), mask === 15);
        assert.deepEqual(categories.resolveCategoryDestination(id, language, state),
          mask === 15 ? { id, language, pathname, absoluteUrl: new URL(pathname, registry.siteUrl).href } : null);
      }
    }
  }
  for (const key of ['publicationApproved', 'routeImplemented', 'enabled']) {
    assert.equal(categories.canPublishCategory({ ...active, [key]: 'true' }), false);
  }
  assert.equal(categories.canPublishCategory(null), false);
});

test('route identities, strict path validation and invalid inputs', () => {
  for (const id of categories.getCategoryIds()) {
    for (const language of registry.supportedLanguages) {
      const pathname = registry.categories[id].localized[language].pathname;
      assert.deepEqual(categories.identifyCategoryRoute(pathname.slice(0, -1)), { id, language, pathname });
    }
  }
  for (const pathname of ['//en/tours/', '/en//tours/', '/en/../tours/', '/en/%74ours/', '/en/tours/?x=1', '/en/tours/#x', 'https://example.com/']) {
    assert.equal(categories.identifyCategoryRoute(pathname), null);
  }
  assert.throws(() => categories.getPlannedCategoryPath('unknown', 'en'));
  assert.throws(() => categories.getPlannedCategoryPath('tours', 'fr'));
});

test('synthetic activation through actual runtime routing, isolated Vite registry', async () => {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, watch: null, hmr: false },
    appType: 'custom'
  });
  try {
    const { default: fixture } = await server.ssrLoadModule('/src/data/category-registry.json');
    const api = await server.ssrLoadModule('/src/i18n/category-routes.mjs');
    const runtime = await server.ssrLoadModule('/src/i18n/runtime-language-routing.ts');
    const inactive = { contentStatus: 'draft', publicationApproved: false, routeImplemented: false, enabled: false };
    for (const id of api.getCategoryIds()) {
      const localized = fixture.categories[id].localized;
      const saved = structuredClone(localized);
      try {
        for (const mask of [0, 1, 2, 3, 0]) {
          for (const [index, language] of registry.supportedLanguages.entries()) {
            Object.assign(localized[language], mask & (1 << index) ? active : inactive);
          }
          for (const [index, language] of registry.supportedLanguages.entries()) {
            const enabled = Boolean(mask & (1 << index));
            const pathname = localized[language].pathname;
            assert.equal(api.getPublicCategoryPath(id, language), enabled ? pathname : null);
            assert.equal(runtime.isImplementedGeneralPath(pathname), enabled);
            for (const source of Object.values(localized)) {
              const result = runtime.resolveRuntimeLanguageSwitch(source.pathname, language);
              assert.equal(result.equivalent, enabled);
              assert.equal(result.kind, enabled ? 'page' : 'fallback');
              assert.equal(result.pathname, enabled ? pathname : '/' + language + '/');
            }
          }
        }
      } finally {
        for (const language of registry.supportedLanguages) Object.assign(localized[language], saved[language]);
      }
    }
  } finally {
    await server.close();
  }
});

test('duplicate localized paths fail at module initialization', async () => {
  const duplicate = structuredClone(registry);
  duplicate.categories.activities.localized.en.slug = duplicate.categories.tours.localized.en.slug;
  duplicate.categories.activities.localized.en.pathname = duplicate.categories.tours.localized.en.pathname;
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, watch: null, hmr: false },
    appType: 'custom',
    plugins: [{
      name: 'synthetic-duplicate-category-registry',
      enforce: 'pre',
      load(id) {
        if (id.endsWith('/src/data/category-registry.json')) return JSON.stringify(duplicate);
      }
    }]
  });
  try {
    await assert.rejects(
      server.ssrLoadModule('/src/i18n/category-routes.mjs'),
      /Invalid or duplicate category pathname/
    );
  } finally {
    await server.close();
  }
});

test('category publication is independent of experience migration', () => {
  assert.equal(registry.availabilityPolicy.requireExperienceMigrationActive, false);
  for (const id of categories.getCategoryIds()) {
    for (const language of registry.supportedLanguages) {
      for (const migrationActive of [false, true]) {
        assert.ok(categories.resolveCategoryDestination(id, language, { ...active, migrationActive }));
        assert.equal(categories.resolveCategoryDestination(id, language, { ...active, enabled: false, migrationActive }), null);
      }
    }
  }
});

test('the registry exposes only approved category routes without fallback', () => {
  for (const language of registry.supportedLanguages) {
    const expected = [];
    for (const id of categories.getCategoryIds()) {
      const state = registry.categories[id].localized[language];
      const approved = state.contentStatus === 'published' && state.publicationApproved
        && state.routeImplemented && state.enabled;
      assert.equal(categories.getPublicCategoryPath(id, language), approved ? state.pathname : null);
      const route = categories.getPublicCategoryRoute(id, language);
      if (approved) {
        assert.equal(route.language, language);
        assert.equal(route.pathname, state.pathname);
        expected.push(route);
      } else {
        assert.equal(route, null);
      }
    }
    assert.deepEqual(categories.getAvailableCategoryRoutes(language), expected);
  }
  assert.equal(categories.identifyCategoryRoute('/de/touren/'), null);
});
