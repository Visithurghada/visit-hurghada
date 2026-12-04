import test from 'node:test';
import assert from 'node:assert/strict';

import {
  pageRoutes,
  isPageId,
  getPageUrl,
  getAbsolutePageUrl,
  normalizePathname,
  identifyPage,
  getEquivalentPageUrl,
} from '../src/i18n/routes.ts';

import {
  isExperienceId,
  getExperienceIds,
  getExperienceSlug,
  getExperienceUrl,
  getAbsoluteExperienceUrl,
  getExperienceRoutes,
  identifyExperienceRoute,
  getLegacyExperiencePath,
  identifyLegacyExperience,
  getEquivalentExperienceUrl,
  getLegacyExperienceRedirects,
} from '../src/i18n/experience-routes.ts';

const origin = 'https://visit-hurghada.de';
const languages = ['en', 'de'];

test('Static page registry contains eight pages', () => {
  assert.equal(Object.keys(pageRoutes).length, 8);
});

for (const page of Object.keys(pageRoutes)) {
  for (const lang of languages) {
    test(`Static route: ${page} ${lang}`, () => {
      const path = getPageUrl(page, lang);

      assert.ok(path.startsWith(`/${lang}/`));
      assert.ok(path.endsWith('/'));
      assert.equal(identifyPage(path), page);
      assert.equal(
        getAbsolutePageUrl(page, lang),
        origin + path
      );
    });

    test(`Static language switching: ${page} ${lang}`, () => {
      const other = lang === 'en' ? 'de' : 'en';

      assert.equal(
        getEquivalentPageUrl(
          getPageUrl(page, lang), other
        ),
        getPageUrl(page, other)
      );
    });
  }
}

test('Root URL identifies the homepage', () => {
  assert.equal(identifyPage('/'), 'home');
  assert.equal(getEquivalentPageUrl('/', 'de'), '/de/');
});

test('Unknown page returns null', () => {
  assert.equal(identifyPage('/unknown/'), null);
  assert.equal(
    getEquivalentPageUrl('/unknown/', 'de'),
    null
  );
});

test('Trailing slash normalization', () => {
  assert.equal(normalizePathname('/de'), '/de/');
  assert.equal(normalizePathname('/de///'), '/de/');
  assert.equal(normalizePathname('/'), '/');
});

for (const path of [
  '',
  'de/',
  '//example.com/',
  '/de/?test=1',
  '/de/#section',
  '/de/invalid path/',
  '/de/\\invalid/',
]) {
  test(`Rejects invalid pathname: ${path}`, () => {
    assert.throws(() => normalizePathname(path));
  });
}

for (const id of [
  '',
  'unknown',
  'constructor',
  '__proto__',
  'toString',
  null,
  undefined,
]) {
  test(`Rejects invalid identifiers: ${String(id)}`, () => {
    assert.equal(isPageId(id), false);
    assert.equal(isExperienceId(id), false);
    assert.throws(() => getPageUrl(id, 'en'));
    assert.throws(() => getExperienceUrl(id, 'en'));
  });
}

test('Unsupported languages are rejected', () => {
  assert.throws(() => getPageUrl('home', 'fr'));
  assert.throws(() => getExperienceUrl('3072', 'fr'));
});

test('Experience inventory contains 16 experiences', () => {
  assert.equal(getExperienceIds().length, 16);
});

test('Experience inventory contains 32 localized routes', () => {
  assert.equal(getExperienceRoutes().length, 32);
});

test('All localized experience paths are unique', () => {
  const paths = getExperienceRoutes().map(
    route => route.pathname
  );

  assert.equal(new Set(paths).size, paths.length);
});

for (const id of getExperienceIds()) {
  test(`Valid experience ID: ${id}`, () => {
    assert.equal(isExperienceId(id), true);
  });

  for (const lang of languages) {
    test(`Experience route: ${id} ${lang}`, () => {
      const slug = getExperienceSlug(id, lang);
      const path = getExperienceUrl(id, lang);

      assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      assert.equal(path, `/${lang}/trip/${slug}/`);

      assert.equal(
        getAbsoluteExperienceUrl(id, lang),
        origin + path
      );
    });

    test(`Experience identification: ${id} ${lang}`, () => {
      const path = getExperienceUrl(id, lang);
      const route = identifyExperienceRoute(path);

      assert.equal(route.tourId, id);
      assert.equal(route.language, lang);
      assert.equal(route.pathname, path);
    });

    test(`Experience language switching: ${id} ${lang}`, () => {
      const other = lang === 'en' ? 'de' : 'en';

      assert.equal(
        getEquivalentExperienceUrl(
          getExperienceUrl(id, lang),
          other
        ),
        getExperienceUrl(id, other)
      );
    });

    if (getLegacyExperiencePath(id) !== null) {
      test(`Legacy experience switching: ${id} ${lang}`, () => {
        assert.equal(
          getEquivalentExperienceUrl(
            getLegacyExperiencePath(id),
            lang
          ),
          getExperienceUrl(id, lang)
        );
      });
    }
  }

  test(`Legacy experience identification: ${id}`, () => {
    const path = getLegacyExperiencePath(id);

    if (id.startsWith('vh-')) {
      assert.equal(path, null);
      return;
    }

    assert.ok(path.startsWith('/trip/'));
    assert.equal(identifyLegacyExperience(path), id);
  });
}

test('Unknown experience URL returns null', () => {
  assert.equal(
    identifyExperienceRoute('/en/trip/unknown/'),
    null
  );

  assert.equal(
    getEquivalentExperienceUrl('/trip/unknown/', 'de'),
    null
  );
});

test('Legacy redirect inventory contains 15 entries', () => {
  assert.equal(getLegacyExperienceRedirects().length, 15);
});

test('Legacy redirect sources are unique', () => {
  const sources = getLegacyExperienceRedirects().map(
    redirect => redirect.source
  );

  assert.equal(new Set(sources).size, sources.length);
});

for (const redirect of getLegacyExperienceRedirects()) {
  test(`Permanent redirect: ${redirect.tourId}`, () => {
    assert.equal(redirect.status, 301);

    assert.notEqual(
      redirect.source,
      redirect.destination
    );

    assert.equal(
      redirect.destination,
      getExperienceUrl(redirect.tourId, 'en')
    );

    assert.equal(
      identifyExperienceRoute(
        redirect.destination
      ).tourId,
      redirect.tourId
    );
  });
}

test('Native Orange Bay has no legacy redirect', () => {
  assert.equal(
    getLegacyExperiencePath('vh-000001'),
    null
  );

  assert.equal(
    getLegacyExperienceRedirects().some(
      item => item.tourId === 'vh-000001'
    ),
    false
  );
});

test('Native Orange Bay English URL', () => {
  assert.equal(
    getExperienceUrl('vh-000001', 'en'),
    '/en/trip/private-orange-bay-speedboat/'
  );
});

test('Native Orange Bay German URL', () => {
  assert.equal(
    getExperienceUrl('vh-000001', 'de'),
    '/de/trip/private-orange-bay-speedboot/'
  );
});

test('Unregistered native experience is rejected', () => {
  assert.throws(() =>
    getExperienceUrl('vh-999999', 'en')
  );

  assert.throws(() =>
    getLegacyExperiencePath('vh-999999')
  );
});
