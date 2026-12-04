import test from 'node:test';
import assert from 'node:assert/strict';

import registry from '../src/data/seo-url-registry.json' with { type: 'json' };

import {
  getExperiencePreviewSlug,
  getExperiencePreviewPath,
  resolveExperiencePreviewPath,
  isExperiencePreviewPath,
  shouldNoindexExperience
} from '../src/i18n/experience-preview-routes.ts';

import {
  getExperienceSlug,
  getExperienceUrl
} from '../src/i18n/experience-routes.ts';

import {
  getPlannedExperiencePath
} from '../src/i18n/seo-experience-routes.mjs';

const paths = new Set();

for (const id of Object.keys(registry.experiences)) {
  for (const language of registry.supportedLanguages) {
    const slug = getExperienceSlug(id, language);

    const expected =
      `/dev/experiences/preview/${language}/${slug}/`;

    const previous = getExperienceUrl(id, language);

    const planned = getPlannedExperiencePath(
      id,
      language
    );

    test(`${id}/${language}: stable preview slug`, () => {
      assert.equal(
        getExperiencePreviewSlug(id, language),
        slug
      );
    });

    test(`${id}/${language}: stable preview path`, () => {
      assert.equal(
        getExperiencePreviewPath(id, language),
        expected
      );
    });

    test(`${id}/${language}: previous route compatibility`, () => {
      assert.equal(
        resolveExperiencePreviewPath(previous),
        expected
      );
    });

    test(`${id}/${language}: planned SEO compatibility`, () => {
      assert.equal(
        resolveExperiencePreviewPath(planned),
        expected
      );
    });

    test(`${id}/${language}: draft preview noindex`, () => {
      assert.equal(
        shouldNoindexExperience(false, expected),
        true
      );
    });

    test(`${id}/${language}: published preview noindex`, () => {
      assert.equal(
        shouldNoindexExperience(true, expected),
        true
      );
    });

    test(`${id}/${language}: published public page`, () => {
      assert.equal(
        shouldNoindexExperience(true, planned),
        false
      );
    });

    test(`${id}/${language}: unpublished public page`, () => {
      assert.equal(
        shouldNoindexExperience(false, planned),
        true
      );
    });

    paths.add(expected);
  }
}

test('All 32 preview URLs are unique', () => {
  assert.equal(paths.size, 32);
});

test('Unknown experience is rejected', () => {
  assert.throws(() =>
    getExperiencePreviewPath('unknown', 'en')
  );
});

test('Unsupported language is rejected', () => {
  assert.throws(() =>
    getExperiencePreviewPath('3072', 'fr')
  );
});

test('Unknown pathname is rejected', () => {
  assert.throws(() =>
    resolveExperiencePreviewPath('/en/unknown/')
  );
});

test('Legacy unlocalized URL is rejected', () => {
  assert.throws(() =>
    resolveExperiencePreviewPath('/trip/luxor-day-trip/')
  );
});

test('Preview recognized without trailing slash', () => {
  assert.equal(
    isExperiencePreviewPath(
      '/dev/experiences/preview/en/luxor-day-trip'
    ),
    true
  );
});

test('Public pathname is not a preview', () => {
  assert.equal(
    isExperiencePreviewPath('/en/tours/luxor-day-trip/'),
    false
  );
});

test('Unrelated development route is not a preview', () => {
  assert.equal(
    isExperiencePreviewPath('/dev/experiences/cards/en/'),
    false
  );
});

test('Preview namespace remains protected', () => {
  assert.equal(
    shouldNoindexExperience(
      true,
      '/dev/experiences/preview/'
    ),
    true
  );
});

test('Similar namespace is not a preview', () => {
  assert.equal(
    isExperiencePreviewPath(
      '/dev/experiences/preview-other/'
    ),
    false
  );
});
