import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getExperienceIds,
  getExperienceSlug,
  getExperienceUrl,
  getAbsoluteExperienceUrl,
  getExperienceRoutes,
  identifyExperienceRoute,
  getLegacyExperiencePath,
  identifyLegacyExperience,
  getLegacyExperienceRedirects,
  getSeoExperienceIds,
  getPlannedExperiencePath,
  getPlannedExperienceUrl,
  getPreviousExperiencePath,
  getSeoExperienceSection,
  identifySeoExperienceRoute,
  getPlannedExperienceAlternatives,
  getSeoMigrationInventory,
  isSeoMigrationActive
} from '../src/i18n/experience-routes.ts';

import registry from '../src/data/seo-url-registry.json'
  with { type: 'json' };

const ids = getExperienceIds();
const languages = ['en', 'de'];

test('SEO and existing experience inventories agree', () => {
  assert.deepEqual(
    [...getSeoExperienceIds()].sort(),
    [...ids].sort()
  );
});

test('migration remains inactive', () => {
  assert.equal(isSeoMigrationActive(), false);
});

test('existing localized route inventory is preserved', () => {
  assert.equal(getExperienceRoutes().length, 32);
});

test('complete SEO migration inventory is accessible', () => {
  assert.equal(getSeoMigrationInventory().length, 79);
});

test('existing redirect inventory remains unchanged', () => {
  const redirects = getLegacyExperienceRedirects();

  assert.equal(redirects.length, 15);

  for (const redirect of redirects) {
    assert.equal(redirect.status, 301);

    assert.equal(
      redirect.destination,
      getExperienceUrl(redirect.tourId, 'en')
    );
  }
});

for (const id of ids) {
  const entry = registry.experiences[id];

  test(`${id}: legacy identity agrees with SEO registry`, () => {
    const legacy = getLegacyExperiencePath(id);

    assert.equal(legacy, entry.legacyPath);

    if (legacy) {
      assert.equal(
        identifyLegacyExperience(legacy),
        id
      );

      assert.equal(
        identifySeoExperienceRoute(legacy).experienceId,
        id
      );
    }
  });

  test(`${id}: planned section is available`, () => {
    assert.equal(
      getSeoExperienceSection(id),
      entry.section
    );
  });

  test(`${id}: planned alternatives remain separate`, () => {
    const alternatives =
      getPlannedExperienceAlternatives(id);

    assert.equal(alternatives.length, 2);

    for (const alternative of alternatives) {
      assert.equal(
        alternative.pathname,
        entry.localized[alternative.language].pathname
      );

      assert.notEqual(
        alternative.pathname,
        getExperienceUrl(id, alternative.language)
      );
    }
  });

  for (const language of languages) {
    const localized = entry.localized[language];

    test(`${id}/${language}: existing URL contract`, () => {
      const current = getExperienceUrl(id, language);

      assert.equal(
        current,
        getPreviousExperiencePath(id, language)
      );

      assert.equal(
        current,
        `/${language}/trip/${getExperienceSlug(id, language)}/`
      );
    });

    test(`${id}/${language}: existing absolute URL`, () => {
      assert.equal(
        getAbsoluteExperienceUrl(id, language),
        registry.siteUrl + localized.previousPath
      );
    });

    test(`${id}/${language}: planned SEO URL`, () => {
      assert.equal(
        getPlannedExperiencePath(id, language),
        localized.pathname
      );

      assert.equal(
        getPlannedExperienceUrl(id, language),
        localized.absoluteUrl
      );
    });

    test(`${id}/${language}: route identity parity`, () => {
      const current = identifyExperienceRoute(
        localized.previousPath
      );

      const planned = identifySeoExperienceRoute(
        localized.pathname
      );

      assert.equal(current.tourId, id);
      assert.equal(planned.experienceId, id);
      assert.equal(current.language, language);
      assert.equal(planned.language, language);
    });

    test(`${id}/${language}: planned route is not activated`, () => {
      assert.equal(
        identifyExperienceRoute(localized.pathname),
        null
      );

      assert.equal(
        entry.publicationApproved,
        false
      );

      assert.equal(entry.redirectActive, false);
    });
  }
}

test('native experience has no legacy redirect', () => {
  assert.equal(
    getLegacyExperiencePath('vh-000001'),
    null
  );
});

test('unknown experience remains rejected', () => {
  assert.throws(() =>
    getExperienceUrl('vh-999999', 'en')
  );

  assert.throws(() =>
    getPlannedExperiencePath('vh-999999', 'en')
  );
});

test('unsupported languages remain rejected', () => {
  assert.throws(() =>
    getExperienceUrl('3072', 'fr')
  );

  assert.throws(() =>
    getPlannedExperiencePath('3072', 'fr')
  );
});
