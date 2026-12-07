import test, {
  before,
  after
} from 'node:test';

import assert from 'node:assert/strict';

import { createServer } from 'vite';

import categoryRegistry from '../src/data/category-registry.json' with { type: 'json' };
import registry from '../src/data/seo-url-registry.json' with { type: 'json' };

let server;
let adapter;
let publication;
let preview;
let routes;

before(async () => {
  server = await createServer({
    configFile: false,
    server: {
      middlewareMode: true,
      watch: null,
      hmr: false
    },
    appType: 'custom'
  });

  adapter = await server.ssrLoadModule(
    '/src/i18n/runtime-language-routing.ts'
  );

  publication = await server.ssrLoadModule(
    '/src/i18n/experience-registry.ts'
  );

  preview = await server.ssrLoadModule(
    '/src/i18n/experience-preview-routes.ts'
  );

  routes = await server.ssrLoadModule(
    '/src/i18n/routes.ts'
  );
});

after(async () => {
  await server?.close();
});

const languages = registry.supportedLanguages;

function expectedPublic(id, language) {
  const context =
    adapter.createRuntimeLanguageContext(false);

  const published =
    context.getPublicRoute(id, language);

  if (published) {
    return {
      language,
      pathname: published.pathname,
      kind: 'experience',
      equivalent: true
    };
  }

  const legacy =
    registry.experiences[id].legacyPath;

  if (
    language === 'en' &&
    legacy &&
    adapter.isAvailableLegacyPath(legacy)
  ) {
    return {
      language,
      pathname: legacy,
      kind: 'legacy-experience',
      equivalent: true
    };
  }

  return {
    language,
    pathname: `/${language}/`,
    kind: 'fallback',
    equivalent: false
  };
}

for (const [id, entry] of Object.entries(
  registry.experiences
)) {
  for (const sourceLanguage of languages) {
    const source =
      entry.localized[sourceLanguage];

    test(
      `${id}/${sourceLanguage}: actual publication contract`,
      () => {
        const actual =
          publication.getLocalizedExperience(
            id,
            sourceLanguage
          );

        const draft =
          publication.getLocalizedExperience(
            id,
            sourceLanguage,
            { preview: true }
          );

        assert.equal(actual, null);
        assert.ok(draft);
        assert.equal(draft.published, false);

        const context =
          adapter.createRuntimeLanguageContext(false);

        assert.equal(
          context.getPublicRoute(
            id,
            sourceLanguage
          ),
          null
        );
      }
    );

    for (const language of languages) {
      for (const pathname of [
        source.previousPath,
        source.pathname
      ]) {
        test(
          `${pathname} -> ${language}: actual public routing`,
          () => {
            assert.deepEqual(
              adapter.resolveRuntimeLanguageSwitch(
                pathname,
                language
              ),
              expectedPublic(id, language)
            );
          }
        );
      }

      test(
        `${id} preview ${sourceLanguage} -> ${language}`,
        () => {
          const sourcePath =
            preview.getExperiencePreviewPath(
              id,
              sourceLanguage
            );

          const targetPath =
            preview.getExperiencePreviewPath(
              id,
              language
            );

          assert.deepEqual(
            adapter.resolveRuntimeLanguageSwitch(
              sourcePath,
              language,
              true
            ),
            {
              language,
              pathname: targetPath,
              kind: 'preview',
              equivalent: true
            }
          );
        }
      );

      test(
        `${id} public preview protection`,
        () => {
          assert.deepEqual(
            adapter.resolveRuntimeLanguageSwitch(
              preview.getExperiencePreviewPath(
                id,
                sourceLanguage
              ),
              language,
              false
            ),
            {
              language,
              pathname: `/${language}/`,
              kind: 'fallback',
              equivalent: false
            }
          );
        }
      );
    }
  }

  if (entry.legacyPath) {
    test(
      `${id}: legacy availability`,
      () => {
        assert.equal(
          adapter.isAvailableLegacyPath(
            entry.legacyPath
          ),
          true
        );
      }
    );

    for (const language of languages) {
      test(
        `${id}: legacy -> ${language}`,
        () => {
          assert.deepEqual(
            adapter.resolveRuntimeLanguageSwitch(
              entry.legacyPath,
              language
            ),
            expectedPublic(id, language)
          );
        }
      );
    }
  }
}

for (const language of languages) {
  test(
    `Root homepage -> ${language}`,
    () => {
      assert.deepEqual(
        adapter.resolveRuntimeLanguageSwitch(
          '/',
          language
        ),
        {
          language,
          pathname: `/${language}/`,
          kind: 'page',
          equivalent: true
        }
      );
    }
  );
}

for (const page of [
  'home',
  'activities',
  'tours',
  'hotels',
  'transfers',
  'diving',
  'guide',
  'checkout'
]) {
  for (const sourceLanguage of languages) {
    for (const language of languages) {
      test(
        `${page}/${sourceLanguage} -> ${language}`,
        () => {
          const source =
            routes.getPageUrl(
              page,
              sourceLanguage
            );

          const target =
            routes.getPageUrl(page, language);

          const category = categoryRegistry.categories[page]?.localized[language];
          const available =
            page === 'home' ||
            page === 'checkout' ||
            (category?.contentStatus === 'published' &&
              category.publicationApproved === true &&
              category.routeImplemented === true &&
              category.enabled === true);

          assert.equal(
            adapter.isImplementedGeneralPath(target),
            available
          );

          assert.deepEqual(
            adapter.resolveRuntimeLanguageSwitch(
              source,
              language
            ),
            {
              language,
              pathname: available
                ? target
                : `/${language}/`,
              kind: available
                ? 'page'
                : 'fallback',
              equivalent: available
            }
          );
        }
      );
    }
  }
}

test('Unknown legacy route is unavailable', () => {
  assert.equal(
    adapter.isAvailableLegacyPath(
      '/trip/unknown-tour/'
    ),
    false
  );
});

test('External legacy route is unavailable', () => {
  assert.equal(
    adapter.isAvailableLegacyPath(
      'https://example.com/'
    ),
    false
  );
});

test('External general route is unavailable', () => {
  assert.equal(
    adapter.isImplementedGeneralPath(
      'https://example.com/'
    ),
    false
  );
});

test('Malformed runtime pathname is rejected', () => {
  assert.throws(
    () => adapter.resolveRuntimeLanguageSwitch(
      '//example.com/',
      'en'
    ),
    /Invalid pathname/
  );
});

test('Public context cannot expose previews', () => {
  assert.equal(
    adapter.createRuntimeLanguageContext(false)
      .isPreviewAvailable('3072', 'en'),
    false
  );
});

test('Development flag requires strict boolean', () => {
  assert.equal(
    adapter.createRuntimeLanguageContext('true')
      .development,
    false
  );
});

test('Language alternatives distinguish fallback', () => {
  const alternatives =
    adapter.getRuntimeLanguageAlternatives(
      '/trip/luxor-day-trip/'
    );

  assert.equal(alternatives.length, 2);

  const en = alternatives.find(
    item => item.language === 'en'
  );

  const de = alternatives.find(
    item => item.language === 'de'
  );

  assert.equal(en.equivalent, true);
  assert.equal(de.equivalent, false);
});
