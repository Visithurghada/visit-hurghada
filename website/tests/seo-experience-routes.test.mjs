import test from 'node:test';
import assert from 'node:assert/strict';

import registry from '../src/data/seo-url-registry.json'
  with { type: 'json' };

import {
  normalizeSeoPath,
  getSeoExperienceIds,
  getPlannedExperiencePath,
  getPlannedExperienceUrl,
  getPreviousExperiencePath,
  getLegacyExperiencePath,
  getSeoExperienceSection,
  identifySeoExperienceRoute,
  getPlannedExperienceAlternatives,
  getSeoMigrationInventory,
  isSeoMigrationActive
} from '../src/i18n/seo-experience-routes.mjs';

const ids = getSeoExperienceIds();
const languages = ['en', 'de'];

test('all 16 experience identities preserved', () => {
  assert.equal(ids.length, 16);

  assert.deepEqual(
    ids.sort(),
    Object.keys(registry.experiences).sort()
  );
});

test('migration remains inactive', () => {
  assert.equal(isSeoMigrationActive(), false);
});

test('all publication restrictions preserved', () => {
  for (const entry of Object.values(
    registry.experiences
  )) {
    assert.equal(entry.publicationApproved, false);
    assert.equal(entry.redirectActive, false);
    assert.equal(entry.contentStatus, 'draft');
  }
});

test('all 79 recognized routes are unique', () => {
  const inventory = getSeoMigrationInventory();

  assert.equal(inventory.length, 79);

  assert.equal(
    new Set(
      inventory.map(route => route.pathname)
    ).size,
    79
  );

  assert.equal(
    inventory.filter(
      route => route.kind === 'seo-target'
    ).length,
    32
  );

  assert.equal(
    inventory.filter(
      route => route.kind === 'previous-localized'
    ).length,
    32
  );

  assert.equal(
    inventory.filter(
      route => route.kind === 'wordpress-legacy'
    ).length,
    15
  );
});

for (const id of ids) {

  const entry = registry.experiences[id];

  test(`${id}: category identity preserved`, () => {
    assert.equal(
      getSeoExperienceSection(id),
      entry.section
    );
  });

  test(`${id}: legacy path preserved`, () => {
    const path = getLegacyExperiencePath(id);

    assert.equal(path, entry.legacyPath);

    if (path) {
      assert.deepEqual(
        identifySeoExperienceRoute(path),
        {
          experienceId: id,
          language: null,
          kind: 'wordpress-legacy',
          pathname: path
        }
      );
    }
  });

  test(`${id}: two planned language alternatives`, () => {
    const alternatives =
      getPlannedExperienceAlternatives(id);

    assert.equal(alternatives.length, 2);

    for (const alternative of alternatives) {
      assert.equal(
        alternative.pathname,
        entry.localized[
          alternative.language
        ].pathname
      );

      assert.equal(
        alternative.absoluteUrl,
        registry.siteUrl + alternative.pathname
      );
    }
  });

  for (const language of languages) {

    const localized = entry.localized[language];

    test(`${id}/${language}: SEO target path`, () => {
      assert.equal(
        getPlannedExperiencePath(id, language),
        localized.pathname
      );
    });

    test(`${id}/${language}: absolute SEO URL`, () => {
      assert.equal(
        getPlannedExperienceUrl(id, language),
        localized.absoluteUrl
      );
    });

    test(`${id}/${language}: target identification`, () => {
      assert.deepEqual(
        identifySeoExperienceRoute(
          localized.pathname
        ),
        {
          experienceId: id,
          language,
          kind: 'seo-target',
          pathname: localized.pathname
        }
      );
    });

    test(`${id}/${language}: previous route preserved`, () => {
      assert.equal(
        getPreviousExperiencePath(id, language),
        localized.previousPath
      );

      assert.deepEqual(
        identifySeoExperienceRoute(
          localized.previousPath
        ),
        {
          experienceId: id,
          language,
          kind: 'previous-localized',
          pathname: localized.previousPath
        }
      );
    });

    test(`${id}/${language}: trailing slash normalization`, () => {
      assert.deepEqual(
        identifySeoExperienceRoute(
          localized.pathname.slice(0, -1)
        ),
        identifySeoExperienceRoute(
          localized.pathname
        )
      );
    });

    test(`${id}/${language}: category-specific URL`, () => {

      const prefixes = {
        tours: {
          en: 'tours',
          de: 'ausfluege'
        },
        activities: {
          en: 'activities',
          de: 'aktivitaeten'
        },
        diving: {
          en: 'diving',
          de: 'tauchen'
        }
      };

      assert.equal(
        localized.pathname,
        `/${language}/${prefixes[entry.section][language]}/${localized.slug}/`
      );
    });
  }
}

test('Luxor SEO paths are correct', () => {
  assert.equal(
    getPlannedExperiencePath('3072', 'en'),
    '/en/tours/luxor-day-trip/'
  );

  assert.equal(
    getPlannedExperiencePath('3072', 'de'),
    '/de/ausfluege/luxor-tagesausflug/'
  );
});

test('native experience has no invented WordPress URL', () => {
  assert.equal(
    getLegacyExperiencePath('vh-000001'),
    null
  );

  assert.equal(
    getPlannedExperiencePath('vh-000001', 'en'),
    '/en/tours/private-orange-bay-speedboat/'
  );
});

test('numeric imported experience IDs resolve', () => {
  assert.equal(
    getPlannedExperiencePath(3072, 'en'),
    getPlannedExperiencePath('3072', 'en')
  );
});

test('unknown experience IDs are rejected', () => {
  for (const id of [
    'unknown',
    'vh-999999',
    '__proto__',
    'constructor'
  ]) {
    assert.throws(
      () => getPlannedExperiencePath(id, 'en'),
      RangeError
    );
  }
});

test('unsupported languages are rejected', () => {
  for (const language of [
    'fr',
    'EN',
    '',
    null
  ]) {
    assert.throws(
      () => getPlannedExperiencePath(
        '3072',
        language
      ),
      RangeError
    );
  }
});

test('unregistered routes do not resolve', () => {
  for (const pathname of [
    '/',
    '/en/',
    '/de/',
    '/en/checkout/',
    '/de/checkout/',
    '/en/tours/unknown/',
    '/fr/tours/luxor-day-trip/',
    '/dev/experiences/preview/en/luxor-day-trip/'
  ]) {
    assert.equal(
      identifySeoExperienceRoute(pathname),
      null
    );
  }
});

test('unsafe and malformed paths are rejected', () => {
  for (const pathname of [
    null,
    undefined,
    '',
    'en/tours/luxor-day-trip/',
    '//example.com/',
    'https://example.com/',
    '/en//tours/',
    '/en/../tours/',
    '/en/./tours/',
    '/en/%2e%2e/',
    '/en/tours/?query=1',
    '/en/tours/#section',
    '/en\\tours/',
    '/en/tours/invalid slug/'
  ]) {
    assert.equal(normalizeSeoPath(pathname), null);

    assert.equal(
      identifySeoExperienceRoute(pathname),
      null
    );
  }
});

test('route inventory cannot mutate internal index', () => {
  const inventory = getSeoMigrationInventory();

  const original = inventory[0].pathname;

  inventory[0].pathname = '/modified/';

  assert.ok(
    identifySeoExperienceRoute(original)
  );

  assert.equal(
    identifySeoExperienceRoute('/modified/'),
    null
  );
});
