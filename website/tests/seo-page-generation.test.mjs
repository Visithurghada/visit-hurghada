import test from 'node:test';
import assert from 'node:assert/strict';

import registry from '../src/data/seo-url-registry.json' with { type: 'json' };

import {
  canGenerateSeoPage,
  getSeoPageParams,
  shouldGenerateSeoExperience,
  buildSeoStaticPaths
} from '../src/i18n/seo-page-generation.ts';

const candidates = [];

for (const [id, entry] of Object.entries(
  registry.experiences
)) {
  for (const language of registry.supportedLanguages) {
    candidates.push({
      id,
      language,
      published: true,
      expectedPath: entry.localized[language].pathname
    });
  }
}

for (const migrationActive of [false, true]) {
  for (const publicationApproved of [false, true]) {
    for (const contentPublished of [false, true]) {
      test(
        `Publication gate: ${migrationActive}/${publicationApproved}/${contentPublished}`,
        () => {
          assert.equal(
            canGenerateSeoPage({
              migrationActive,
              publicationApproved,
              contentPublished
            }),
            migrationActive &&
              publicationApproved &&
              contentPublished
          );
        }
      );
    }
  }
}

test('Publication requires explicit boolean approval', () => {
  assert.equal(
    canGenerateSeoPage({
      migrationActive: true,
      publicationApproved: 'true',
      contentPublished: true
    }),
    false
  );
});

test('Complete localized candidate inventory', () => {
  assert.equal(candidates.length, 32);
});

for (const candidate of candidates) {
  const { id, language, expectedPath } = candidate;

  test(`${id}/${language}: correct route parameters`, () => {
    const params = getSeoPageParams(id, language);

    assert.equal(params.lang, language);

    assert.equal(
      `/${params.lang}/${params.section}/${params.slug}/`,
      expectedPath
    );
  });

  test(`${id}/${language}: inactive migration blocks generation`, () => {
    assert.equal(
      shouldGenerateSeoExperience(candidate),
      false
    );
  });

  test(`${id}/${language}: draft remains blocked`, () => {
    assert.equal(
      shouldGenerateSeoExperience({
        ...candidate,
        published: false
      }),
      false
    );
  });
}

test('Inactive migration generates zero SEO pages', () => {
  assert.deepEqual(
    buildSeoStaticPaths(candidates),
    []
  );
});

test('Empty content inventory generates zero pages', () => {
  assert.deepEqual(
    buildSeoStaticPaths([]),
    []
  );
});

test('Simulated approved migration generates 32 unique routes', () => {
  const paths = buildSeoStaticPaths(
    candidates,
    () => true
  );

  assert.equal(paths.length, 32);

  const unique = new Set(
    paths.map(({ params }) =>
      `/${params.lang}/${params.section}/${params.slug}/`
    )
  );

  assert.equal(unique.size, 32);

  assert.deepEqual(
    [...unique].sort(),
    candidates.map(
      candidate => candidate.expectedPath
    ).sort()
  );
});

test('Generated routes preserve original experience objects', () => {
  const paths = buildSeoStaticPaths(
    candidates,
    () => true
  );

  paths.forEach((path, index) => {
    assert.equal(
      path.props.experience,
      candidates[index]
    );
  });
});

test('Simulated partial migration generates selected pages only', () => {
  const paths = buildSeoStaticPaths(
    candidates,
    candidate =>
      candidate.id === '3072' &&
      candidate.language === 'en'
  );

  assert.equal(paths.length, 1);

  assert.deepEqual(paths[0].params, {
    lang: 'en',
    section: 'tours',
    slug: 'luxor-day-trip'
  });
});

test('Duplicate static routes are rejected', () => {
  assert.throws(
    () => buildSeoStaticPaths(
      [candidates[0], candidates[0]],
      () => true
    ),
    /Duplicate SEO static path/
  );
});

test('Draft cannot bypass generation safeguard', () => {
  assert.throws(
    () => buildSeoStaticPaths(
      [{
        ...candidates[0],
        published: false
      }],
      () => true
    ),
    /Unpublished SEO candidate/
  );
});

test('Unknown experience is rejected', () => {
  assert.throws(
    () => shouldGenerateSeoExperience({
      id: 'vh-999999',
      language: 'en',
      published: true
    }),
    /Missing SEO registry entry/
  );
});

test('Unsupported language is rejected', () => {
  assert.throws(
    () => getSeoPageParams('3072', 'fr')
  );
});

test('Unknown route identity is rejected', () => {
  assert.throws(
    () => getSeoPageParams('vh-999999', 'en')
  );
});
