import test from 'node:test';
import assert from 'node:assert/strict';

import {
  supportedLanguages,
  defaultLanguage,
  languageConfig,
  internationalizationConfig,
  isSupportedLanguage,
  resolveLanguage,
  getLanguageConfig,
  getLanguagePrefix,
} from '../src/i18n/config.ts';

import {
  getLangFromUrl,
  useTranslations,
} from '../src/i18n/utils.ts';

import {
  ui,
  languages,
  defaultLang,
} from '../src/i18n/ui.ts';

test('English is the default language', () => {
  assert.equal(defaultLanguage, 'en');
  assert.equal(defaultLang, 'en');
});

test('Supported languages are unique', () => {
  assert.equal(
    new Set(supportedLanguages).size,
    supportedLanguages.length
  );
});

test('English and German are supported', () => {
  assert.deepEqual(supportedLanguages, ['en', 'de']);
});

for (const language of supportedLanguages) {
  test(`Recognizes language: ${language}`, () => {
    assert.equal(isSupportedLanguage(language), true);
    assert.equal(resolveLanguage(language), language);
  });

  test(`Language configuration: ${language}`, () => {
    const config = getLanguageConfig(language);

    assert.equal(config.code, language);
    assert.equal(config.hreflang, language);
    assert.equal(config.direction, 'ltr');
    assert.equal(config.prefix, `/${language}/`);
    assert.equal(config.nativeName, languages[language]);
    assert.ok(config.locale);
  });

  test(`Language prefix: ${language}`, () => {
    assert.equal(
      getLanguagePrefix(language),
      `/${language}/`
    );
  });

  test(`Translation key parity: ${language}`, () => {
    assert.deepEqual(
      Object.keys(ui[language]).sort(),
      Object.keys(ui.en).sort()
    );
  });

  for (const key of Object.keys(ui.en)) {
    test(`Translation ${language}: ${key}`, () => {
      const t = useTranslations(language);

      assert.equal(typeof t(key), 'string');
      assert.ok(t(key).trim().length > 0);
      assert.equal(t(key), ui[language][key]);
    });
  }
}

const invalidLanguages = [
  undefined,
  null,
  '',
  'EN',
  'DE',
  'fr',
  'es',
  'ar',
  'ru',
  'en-US',
  'de-DE',
  'constructor',
  'prototype',
  '__proto__',
  'toString',
  'hasOwnProperty',
  123,
  true,
  false,
  {},
  [],
];

for (const value of invalidLanguages) {
  test(`Rejects unsupported language: ${String(value)}`, () => {
    assert.equal(isSupportedLanguage(value), false);
    assert.equal(resolveLanguage(value), 'en');
  });
}

const urlCases = [
  ['/', 'en'],
  ['/en', 'en'],
  ['/en/', 'en'],
  ['/de', 'de'],
  ['/de/', 'de'],
  ['/en/checkout/', 'en'],
  ['/de/checkout/', 'de'],
  ['/en/trip/luxor-day-trip/', 'en'],
  ['/de/trip/luxor-tagesausflug/', 'de'],
  ['/trip/luxor-day-trip/', 'en'],
  ['/fr/', 'en'],
  ['/constructor/', 'en'],
  ['/__proto__/', 'en'],
  ['/toString/', 'en'],
  ['/DE/', 'en'],
  ['/de/?currency=USD', 'de'],
  ['/de/#experiences', 'de'],
];

for (const [path, expected] of urlCases) {
  test(`Detects language from URL: ${path}`, () => {
    const url = new URL(
      path,
      internationalizationConfig.siteUrl
    );

    assert.equal(getLangFromUrl(url), expected);
  });
}

test('English homepage translation', () => {
  assert.equal(
    useTranslations('en')('hero.title'),
    'Discover Hurghada'
  );
});

test('German homepage translation', () => {
  assert.equal(
    useTranslations('de')('hero.title'),
    'Entdecke Hurghada'
  );
});

test('Unsupported language falls back to English', () => {
  assert.equal(
    useTranslations('fr')('hero.title'),
    ui.en['hero.title']
  );
});

test('Production domain uses HTTPS', () => {
  const url = new URL(
    internationalizationConfig.siteUrl
  );

  assert.equal(url.protocol, 'https:');
  assert.equal(url.hostname, 'visit-hurghada.de');
});

test('Default language prefix is enabled', () => {
  assert.equal(
    internationalizationConfig.prefixDefaultLanguage,
    true
  );
});

test('Trailing slash convention is enabled', () => {
  assert.equal(
    internationalizationConfig.trailingSlash,
    true
  );
});

test('Automatic language redirects are disabled', () => {
  assert.equal(
    internationalizationConfig.automaticLanguageRedirect,
    false
  );
});

test('Fallback language matches the default language', () => {
  assert.equal(
    internationalizationConfig.fallbackLanguage,
    defaultLanguage
  );
});

test('Language configuration matches supported languages', () => {
  assert.deepEqual(
    Object.keys(languageConfig).sort(),
    [...supportedLanguages].sort()
  );
});
