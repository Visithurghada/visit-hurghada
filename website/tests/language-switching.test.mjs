import test from 'node:test';
import assert from 'node:assert/strict';

import {
  resolveLanguageSwitch,
  getLanguageAlternatives,
  getLanguageSwitchUrl,
} from '../src/i18n/language-switching.ts';

import {
  pageRoutes,
  getPageUrl,
} from '../src/i18n/routes.ts';

import {
  getExperienceIds,
  getExperienceUrl,
  getLegacyExperiencePath,
} from '../src/i18n/experience-routes.ts';

const languages = ['en', 'de'];

for (const page of Object.keys(pageRoutes)) {
  for (const source of languages) {
    for (const target of languages) {
      test(`Page: ${page} ${source} -> ${target}`, () => {
        const result = resolveLanguageSwitch(
          getPageUrl(page, source),
          target
        );

        assert.equal(result.language, target);
        assert.equal(
          result.pathname,
          getPageUrl(page, target)
        );
        assert.equal(result.kind, 'page');
        assert.equal(result.equivalent, true);
      });
    }
  }
}

for (const id of getExperienceIds()) {
  for (const source of languages) {
    for (const target of languages) {
      test(`Experience: ${id} ${source} -> ${target}`, () => {
        const result = resolveLanguageSwitch(
          getExperienceUrl(id, source),
          target
        );

        assert.equal(result.language, target);
        assert.equal(
          result.pathname,
          getExperienceUrl(id, target)
        );
        assert.equal(result.kind, 'experience');
        assert.equal(result.equivalent, true);
      });
    }
  }

  if (getLegacyExperiencePath(id) !== null) {
    for (const target of languages) {
      test(`Legacy experience: ${id} -> ${target}`, () => {
        const result = resolveLanguageSwitch(
          getLegacyExperiencePath(id),
          target
        );

        assert.equal(
          result.pathname,
          getExperienceUrl(id, target)
        );
        assert.equal(result.kind, 'legacy-experience');
        assert.equal(result.equivalent, true);
      });
    }
  }

  test(`Language alternatives: ${id}`, () => {
    const alternatives = getLanguageAlternatives(
      getExperienceUrl(id, 'en')
    );

    assert.equal(alternatives.length, 2);

    for (const alternative of alternatives) {
      assert.equal(alternative.equivalent, true);
      assert.equal(
        alternative.pathname,
        getExperienceUrl(id, alternative.language)
      );
    }
  });
}

for (const language of languages) {
  test(`Root homepage -> ${language}`, () => {
    const result = resolveLanguageSwitch('/', language);

    assert.equal(
      result.pathname,
      getPageUrl('home', language)
    );
    assert.equal(result.equivalent, true);
  });

  test(`Unknown page fallback: ${language}`, () => {
    const result = resolveLanguageSwitch(
      '/unknown-page/',
      language
    );

    assert.equal(
      result.pathname,
      getPageUrl('home', language)
    );
    assert.equal(result.kind, 'fallback');
    assert.equal(result.equivalent, false);
  });

  test(`Unknown experience fallback: ${language}`, () => {
    const result = resolveLanguageSwitch(
      '/en/trip/unknown-experience/',
      language
    );

    assert.equal(result.kind, 'fallback');
    assert.equal(result.equivalent, false);
  });
}

test('Unknown page alternatives are not equivalent', () => {
  const alternatives = getLanguageAlternatives(
    '/unknown/'
  );

  assert.equal(alternatives.length, 2);
  assert.ok(
    alternatives.every(item => !item.equivalent)
  );
});

test('Path without trailing slash is supported', () => {
  assert.equal(
    getLanguageSwitchUrl('/de/checkout', 'en'),
    '/en/checkout/'
  );
});

for (const language of [
  'fr',
  'ar',
  'EN',
  'constructor',
  '__proto__',
  null,
  undefined,
]) {
  test(`Rejects unsupported language: ${String(language)}`, () => {
    assert.throws(() =>
      resolveLanguageSwitch('/en/', language)
    );
  });
}

for (const pathname of [
  '',
  'en/',
  '//external.com/',
  'https://external.com/',
  '/en/?test=1',
  '/en/#section',
  '/en/invalid path/',
  '/en/\\invalid/',
]) {
  test(`Rejects invalid pathname: ${pathname}`, () => {
    assert.throws(() =>
      resolveLanguageSwitch(pathname, 'de')
    );
  });
}

test('Native Orange Bay switches from English to German', () => {
  const result = resolveLanguageSwitch(
    '/en/trip/private-orange-bay-speedboat/',
    'de'
  );

  assert.equal(
    result.pathname,
    '/de/trip/private-orange-bay-speedboot/'
  );

  assert.equal(result.kind, 'experience');
  assert.equal(result.equivalent, true);
});

test('Native Orange Bay switches from German to English', () => {
  const result = resolveLanguageSwitch(
    '/de/trip/private-orange-bay-speedboot/',
    'en'
  );

  assert.equal(
    result.pathname,
    '/en/trip/private-orange-bay-speedboat/'
  );

  assert.equal(result.kind, 'experience');
  assert.equal(result.equivalent, true);
});
