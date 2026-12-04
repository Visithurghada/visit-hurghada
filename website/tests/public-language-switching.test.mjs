import test from 'node:test';
import assert from 'node:assert/strict';

import registry from '../src/data/seo-url-registry.json' with { type: 'json' };

import {
  resolvePublicLanguageSwitch,
  getPublicLanguageAlternatives
} from '../src/i18n/public-language-switching.ts';

import {
  resolvePublicExperienceRoute
} from '../src/i18n/public-experience-routes.ts';

import {
  getExperiencePreviewPath
} from '../src/i18n/experience-preview-routes.ts';

import {
  pageRoutes
} from '../src/i18n/routes.ts';

const languages = registry.supportedLanguages;

const availablePages = new Set([
  '/en/',
  '/de/',
  '/en/checkout/',
  '/de/checkout/'
]);

const legacyPaths = new Set(
  Object.values(registry.experiences)
    .map(entry => entry.legacyPath)
    .filter(Boolean)
);

function context(options = {}) {
  const {
    development = false,
    published = false,
    migrationActive = false,
    publicationApproved = false,
    legacyAvailable = true,
    previewAvailable = true
  } = options;

  return {
    development,

    isPageAvailable: pathname =>
      availablePages.has(pathname),

    isLegacyAvailable: pathname =>
      legacyAvailable &&
      legacyPaths.has(pathname),

    isPreviewAvailable: () =>
      previewAvailable,

    getPublicRoute: (id, language) =>
      resolvePublicExperienceRoute(
        id,
        language,
        {
          contentPublished: published,
          migrationActive,
          publicationApproved
        }
      )
  };
}

function expectResult(
  actual,
  language,
  pathname,
  kind,
  equivalent
) {
  assert.deepEqual(actual, {
    language,
    pathname,
    kind,
    equivalent
  });
}

for (const [id, entry] of Object.entries(
  registry.experiences
)) {
  for (const sourceLanguage of languages) {
    const source =
      entry.localized[sourceLanguage];

    const preview = getExperiencePreviewPath(
      id,
      sourceLanguage
    );

    for (const language of languages) {
      const target = entry.localized[language];

      for (const pathname of [
        source.previousPath,
        source.pathname
      ]) {
        for (const published of [false, true]) {
          for (const migrationActive of [false, true]) {
            for (const publicationApproved of [false, true]) {
              const state = {
                published,
                migrationActive,
                publicationApproved
              };

              test(
                `${id} ${pathname} -> ${language} ${JSON.stringify(state)}`,
                () => {
                  const actual =
                    resolvePublicLanguageSwitch(
                      pathname,
                      language,
                      context(state)
                    );

                  if (!published) {
                    const legacy =
                      language === 'en' &&
                      entry.legacyPath;

                    expectResult(
                      actual,
                      language,
                      legacy || `/${language}/`,
                      legacy
                        ? 'legacy-experience'
                        : 'fallback',
                      Boolean(legacy)
                    );

                    return;
                  }

                  const useSeo =
                    migrationActive &&
                    publicationApproved;

                  expectResult(
                    actual,
                    language,
                    useSeo
                      ? target.pathname
                      : target.previousPath,
                    'experience',
                    true
                  );
                }
              );
            }
          }
        }
      }

      test(
        `${id} preview ${sourceLanguage} -> ${language}`,
        () => {
          expectResult(
            resolvePublicLanguageSwitch(
              preview,
              language,
              context({ development: true })
            ),
            language,
            getExperiencePreviewPath(id, language),
            'preview',
            true
          );
        }
      );

      test(
        `${id} preview blocked in public context`,
        () => {
          expectResult(
            resolvePublicLanguageSwitch(
              preview,
              language,
              context()
            ),
            language,
            `/${language}/`,
            'fallback',
            false
          );
        }
      );

      test(
        `${id} unavailable preview destination`,
        () => {
          expectResult(
            resolvePublicLanguageSwitch(
              preview,
              language,
              context({
                development: true,
                previewAvailable: false
              })
            ),
            language,
            `/${language}/`,
            'fallback',
            false
          );
        }
      );
    }
  }

  if (entry.legacyPath) {
    for (const language of languages) {
      test(
        `${id} legacy -> ${language}`,
        () => {
          expectResult(
            resolvePublicLanguageSwitch(
              entry.legacyPath,
              language,
              context()
            ),
            language,
            language === 'en'
              ? entry.legacyPath
              : '/de/',
            language === 'en'
              ? 'legacy-experience'
              : 'fallback',
            language === 'en'
          );
        }
      );

      test(
        `${id} unavailable legacy -> ${language}`,
        () => {
          expectResult(
            resolvePublicLanguageSwitch(
              entry.legacyPath,
              language,
              context({
                legacyAvailable: false
              })
            ),
            language,
            `/${language}/`,
            'fallback',
            false
          );
        }
      );

      test(
        `${id} migrated legacy -> ${language}`,
        () => {
          expectResult(
            resolvePublicLanguageSwitch(
              entry.legacyPath,
              language,
              context({
                published: true,
                migrationActive: true,
                publicationApproved: true
              })
            ),
            language,
            entry.localized[language].pathname,
            'experience',
            true
          );
        }
      );
    }
  }
}

for (const routes of Object.values(pageRoutes)) {
  for (const source of Object.values(routes)) {
    for (const language of languages) {
      test(
        `${source} -> ${language}: general availability`,
        () => {
          const destination = routes[language];

          const available =
            availablePages.has(destination);

          expectResult(
            resolvePublicLanguageSwitch(
              source,
              language,
              context()
            ),
            language,
            available
              ? destination
              : `/${language}/`,
            available ? 'page' : 'fallback',
            available
          );
        }
      );
    }
  }
}

for (const language of languages) {
  test(`Root homepage -> ${language}`, () => {
    expectResult(
      resolvePublicLanguageSwitch(
        '/',
        language,
        context()
      ),
      language,
      `/${language}/`,
      'page',
      true
    );
  });

  test(`Unknown route -> ${language}`, () => {
    expectResult(
      resolvePublicLanguageSwitch(
        '/unknown-page/',
        language,
        context()
      ),
      language,
      `/${language}/`,
      'fallback',
      false
    );
  });
}

const invalidPaths = [
  '',
  'en/',
  'https://example.com/',
  '//example.com/',
  '/en//tours/',
  '/en/../de/',
  '/en/./tours/',
  '/en/?test=1',
  '/en/#section',
  '/en/%2e%2e/',
  '/en/white space/',
  '/en\\tours/',
  null,
  undefined,
  123,
  {},
  []
];

for (const pathname of invalidPaths) {
  test(
    `Rejects malformed pathname: ${String(pathname)}`,
    () => {
      assert.throws(
        () => resolvePublicLanguageSwitch(
          pathname,
          'en',
          context()
        ),
        /Invalid pathname/
      );
    }
  );
}

for (const language of [
  'fr',
  'ar',
  'EN',
  'constructor',
  '__proto__',
  null,
  undefined
]) {
  test(
    `Rejects unsupported language: ${String(language)}`,
    () => {
      assert.throws(
        () => resolvePublicLanguageSwitch(
          '/',
          language,
          context()
        ),
        /Unsupported language/
      );
    }
  );
}

test('Trailing slash normalization', () => {
  expectResult(
    resolvePublicLanguageSwitch(
      '/en',
      'de',
      context()
    ),
    'de',
    '/de/',
    'page',
    true
  );
});

test('Language alternatives preserve fallback semantics', () => {
  const alternatives =
    getPublicLanguageAlternatives(
      '/trip/luxor-day-trip/',
      context()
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

const validDestination =
  resolvePublicExperienceRoute(
    '3072',
    'en',
    {
      contentPublished: true,
      migrationActive: true,
      publicationApproved: true
    }
  );

for (const [name, overrides] of [
  [
    'mismatched experience identity',
    { experienceId: '11464' }
  ],
  [
    'mismatched language',
    { language: 'de' }
  ],
  [
    'external destination',
    { pathname: 'https://example.com/' }
  ],
  [
    'unregistered destination',
    { pathname: '/en/unknown/' }
  ],
  [
    'incorrect route kind',
    { kind: 'previous-localized' }
  ],
  [
    'noncanonical pathname',
    {
      pathname:
        validDestination.pathname.slice(0, -1)
    }
  ]
]) {
  test(`Rejects ${name}`, () => {
    const invalid = context();

    invalid.getPublicRoute = () => ({
      ...validDestination,
      ...overrides
    });

    assert.throws(
      () => resolvePublicLanguageSwitch(
        '/trip/luxor-day-trip/',
        'en',
        invalid
      ),
      /Invalid public language destination/
    );
  });
}

test('Unavailable target preview falls back safely', () => {
  const partial = context({
    development: true
  });

  partial.isPreviewAvailable =
    (id, language) => language === 'en';

  expectResult(
    resolvePublicLanguageSwitch(
      getExperiencePreviewPath('3072', 'en'),
      'de',
      partial
    ),
    'de',
    '/de/',
    'fallback',
    false
  );
});

test('Unavailable source preview falls back safely', () => {
  const partial = context({
    development: true
  });

  partial.isPreviewAvailable =
    (id, language) => language === 'de';

  expectResult(
    resolvePublicLanguageSwitch(
      getExperiencePreviewPath('3072', 'en'),
      'de',
      partial
    ),
    'de',
    '/de/',
    'fallback',
    false
  );
});

test('Development mode requires strict boolean', () => {
  expectResult(
    resolvePublicLanguageSwitch(
      getExperiencePreviewPath('3072', 'en'),
      'de',
      context({ development: 'true' })
    ),
    'de',
    '/de/',
    'fallback',
    false
  );
});

test('Unavailable German translation preserves English legacy', () => {
  const partial = context();

  partial.getPublicRoute = (id, language) =>
    resolvePublicExperienceRoute(
      id,
      language,
      {
        contentPublished: language === 'en',
        migrationActive: true,
        publicationApproved: true
      }
    );

  expectResult(
    resolvePublicLanguageSwitch(
      '/trip/luxor-day-trip/',
      'de',
      partial
    ),
    'de',
    '/de/',
    'fallback',
    false
  );
});
