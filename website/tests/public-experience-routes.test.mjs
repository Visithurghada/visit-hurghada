import test from 'node:test';
import assert from 'node:assert/strict';

import registry from '../src/data/seo-url-registry.json' with { type: 'json' };

import {
  resolvePublicExperienceRoute,
  getPublicExperienceRoute,
  getPublicExperiencePath,
  getPublicExperienceAbsoluteUrl
} from '../src/i18n/public-experience-routes.ts';

import {
  getExperienceUrl
} from '../src/i18n/experience-routes.ts';

import {
  getPlannedExperiencePath,
  identifySeoExperienceRoute
} from '../src/i18n/seo-experience-routes.mjs';

import {
  shouldGenerateSeoExperience
} from '../src/i18n/seo-page-generation.ts';

const ids = Object.keys(registry.experiences);
const languages = registry.supportedLanguages;

test('Registry contains 32 localized identities', () => {
  assert.equal(ids.length * languages.length, 32);
});

for (const id of ids) {
  for (const language of languages) {
    for (const contentPublished of [false, true]) {
      for (const migrationActive of [false, true]) {
        for (const publicationApproved of [false, true]) {
          const state = {
            contentPublished,
            migrationActive,
            publicationApproved
          };

          test(
            `${id}/${language}: ${JSON.stringify(state)}`,
            () => {
              const result =
                resolvePublicExperienceRoute(
                  id,
                  language,
                  state
                );

              if (!contentPublished) {
                assert.equal(result, null);
                return;
              }

              const useSeo =
                migrationActive && publicationApproved;

              const expected = useSeo
                ? getPlannedExperiencePath(id, language)
                : getExperienceUrl(id, language);

              assert.equal(result.experienceId, id);
              assert.equal(result.language, language);
              assert.equal(result.pathname, expected);

              assert.equal(
                result.absoluteUrl,
                new URL(expected, registry.siteUrl).href
              );

              assert.equal(
                result.kind,
                useSeo
                  ? 'seo-target'
                  : 'previous-localized'
              );

              const identified =
                identifySeoExperienceRoute(
                  result.pathname
                );

              assert.equal(
                identified.experienceId,
                id
              );

              assert.equal(
                identified.language,
                language
              );
            }
          );
        }
      }
    }

    test(`${id}/${language}: draft adapter`, () => {
      const candidate = {
        id,
        language,
        published: false
      };

      assert.equal(
        getPublicExperienceRoute(candidate),
        null
      );

      assert.equal(
        getPublicExperiencePath(candidate),
        null
      );

      assert.equal(
        getPublicExperienceAbsoluteUrl(candidate),
        null
      );
    });

    test(`${id}/${language}: page generation parity`, () => {
      // Synthetic candidate only.
      // No publication files are modified.
      const candidate = {
        id,
        language,
        published: true
      };

      const useSeo =
        shouldGenerateSeoExperience(candidate);

      const expected = useSeo
        ? getPlannedExperiencePath(id, language)
        : getExperienceUrl(id, language);

      const route =
        getPublicExperienceRoute(candidate);

      assert.equal(route.pathname, expected);

      assert.equal(
        getPublicExperiencePath(candidate),
        expected
      );

      assert.equal(
        getPublicExperienceAbsoluteUrl(candidate),
        new URL(expected, registry.siteUrl).href
      );
    });
  }
}

for (const value of [
  undefined,
  null,
  0,
  1,
  'true',
  'false',
  {},
  []
]) {
  test(
    `Publication requires strict boolean: ${String(value)}`,
    () => {
      assert.equal(
        resolvePublicExperienceRoute(
          '3072',
          'en',
          {
            contentPublished: value,
            migrationActive: true,
            publicationApproved: true
          }
        ),
        null
      );

      assert.equal(
        getPublicExperienceRoute({
          id: '3072',
          language: 'en',
          published: value
        }),
        null
      );
    }
  );
}

test('Migration activation requires strict boolean', () => {
  const route = resolvePublicExperienceRoute(
    '3072',
    'en',
    {
      contentPublished: true,
      migrationActive: 'true',
      publicationApproved: true
    }
  );

  assert.equal(route.kind, 'previous-localized');
});

test('SEO approval requires strict boolean', () => {
  const route = resolvePublicExperienceRoute(
    '3072',
    'en',
    {
      contentPublished: true,
      migrationActive: true,
      publicationApproved: 'true'
    }
  );

  assert.equal(route.kind, 'previous-localized');
});

for (const id of [
  'unknown',
  'constructor',
  '__proto__',
  'vh-999999',
  3072,
  null,
  undefined
]) {
  test(`Rejects unknown identity: ${String(id)}`, () => {
    assert.throws(() =>
      resolvePublicExperienceRoute(
        id,
        'en',
        {
          contentPublished: true,
          migrationActive: true,
          publicationApproved: true
        }
      )
    );

    assert.throws(() =>
      getPublicExperienceRoute({
        id,
        language: 'en',
        published: true
      })
    );
  });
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
      assert.throws(() =>
        resolvePublicExperienceRoute(
          '3072',
          language,
          {
            contentPublished: true,
            migrationActive: true,
            publicationApproved: true
          }
        )
      );

      assert.throws(() =>
        getPublicExperienceRoute({
          id: '3072',
          language,
          published: true
        })
      );
    }
  );
}

test('All authorized SEO destinations are unique', () => {
  const routes = ids.flatMap(id =>
    languages.map(language =>
      resolvePublicExperienceRoute(
        id,
        language,
        {
          contentPublished: true,
          migrationActive: true,
          publicationApproved: true
        }
      ).pathname
    )
  );

  assert.equal(routes.length, 32);
  assert.equal(new Set(routes).size, 32);
});

test('No public destinations for draft candidates', () => {
  const routes = ids.flatMap(id =>
    languages.map(language =>
      getPublicExperienceRoute({
        id,
        language,
        published: false
      })
    )
  );

  assert.equal(routes.length, 32);
  assert.ok(routes.every(route => route === null));
});

test('Native experience supports category-specific routing', () => {
  const route = resolvePublicExperienceRoute(
    'vh-000001',
    'de',
    {
      contentPublished: true,
      migrationActive: true,
      publicationApproved: true
    }
  );

  assert.equal(
    route.pathname,
    '/de/ausfluege/private-orange-bay-speedboot/'
  );
});

test("real registry leaves experience migration redirects disabled", async () => {
  const { getActiveExperienceMigrationRedirect, resolveExperienceMigrationRedirect } =
    await import("../src/i18n/experience-migration-redirects.ts");
  const experience = { id: "3072", language: "en", published: true };
  const entry = registry.experiences[experience.id];
  assert.equal(getActiveExperienceMigrationRedirect(entry.legacyPath, experience), null);
  assert.equal(resolveExperienceMigrationRedirect(entry.legacyPath, experience, true), null,
    "a per-URL switch cannot override the SEO migration publication gates");
  for (const language of ["en", "de"]) {
    assert.equal(getActiveExperienceMigrationRedirect(entry.localized[language].previousPath, {
      ...experience, language
    }), null);
  }
});
