import test from 'node:test';
import assert from 'node:assert/strict';

import {
  resolveExperienceRenderingContext,
  allowsPreviewRecommendations
} from '../src/i18n/experience-rendering-context.ts';

import {
  getSeoExperienceIds,
  getPlannedExperiencePath,
  getPreviousExperiencePath
} from '../src/i18n/seo-experience-routes.mjs';

import {
  getExperiencePreviewPath
} from '../src/i18n/experience-preview-routes.ts';

const ids = getSeoExperienceIds();

assert.equal(ids.length, 16);

for (const id of ids) {
  for (const language of ['en', 'de']) {

    const paths = {
      previous: getPreviousExperiencePath(id, language),
      seo: getPlannedExperiencePath(id, language),
      preview: getExperiencePreviewPath(id, language)
    };

    for (const [kind, pathname] of Object.entries(paths)) {
      for (const development of [false, true]) {
        for (const published of [false, true]) {
          for (const trailingSlash of [false, true]) {

            const path = trailingSlash
              ? pathname
              : pathname.replace(/\/$/, '');

            test(
              `${id}:${language}:${kind}:dev=${development}:published=${published}:slash=${trailingSlash}`,
              () => {

                const input = {
                  pathname: path,
                  development,
                  published
                };

                if (kind === 'preview') {

                  if (development) {
                    assert.equal(
                      resolveExperienceRenderingContext(input),
                      'preview'
                    );
                  } else {
                    assert.throws(
                      () => resolveExperienceRenderingContext(input),
                      /requires development mode/
                    );
                  }

                } else if (published) {

                  assert.equal(
                    resolveExperienceRenderingContext(input),
                    'public'
                  );

                } else {

                  assert.throws(
                    () => resolveExperienceRenderingContext(input),
                    /requires preview rendering context/
                  );

                }
              }
            );
          }
        }
      }
    }
  }
}

for (const context of ['public', 'preview']) {
  for (const development of [false, true]) {
    for (const allowed of [false, true]) {

      test(
        `Recommendation gate: ${context}:${development}:${allowed}`,
        () => {
          assert.equal(
            allowsPreviewRecommendations(
              context,
              development,
              allowed
            ),
            context === 'preview' &&
              development &&
              allowed
          );
        }
      );
    }
  }
}

const invalidPaths = [
  '',
  'en/trip/example/',
  '//example.com/',
  '/en//trip/example/',
  '/en/trip/../example/',
  '/en/trip/./example/',
  '/en/trip/example/?preview=true',
  '/en/trip/example/#booking',
  '/en/trip/%65xample/',
  '/en/trip/example name/',
  '/en\\trip\\example/',
  null,
  undefined
];

for (const pathname of invalidPaths) {
  test(
    `Reject invalid pathname: ${String(pathname)}`,
    () => {
      assert.throws(
        () => resolveExperienceRenderingContext({
          pathname,
          development: true,
          published: true
        }),
        /Invalid experience rendering pathname/
      );
    }
  );
}

test('Development mode alone cannot enable previews', () => {
  assert.equal(
    resolveExperienceRenderingContext({
      pathname: '/en/trip/luxor-day-trip/',
      development: true,
      published: true
    }),
    'public'
  );
});

test('Published content retains explicit preview context', () => {
  assert.equal(
    resolveExperienceRenderingContext({
      pathname: getExperiencePreviewPath('3072', 'en'),
      development: true,
      published: true
    }),
    'preview'
  );
});

test('Preview-like pathname does not enable preview context', () => {
  assert.equal(
    resolveExperienceRenderingContext({
      pathname: '/dev/experiences/preview-example/',
      development: true,
      published: true
    }),
    'public'
  );
});

test('Non-boolean development value cannot authorize previews', () => {
  assert.throws(
    () => resolveExperienceRenderingContext({
      pathname: getExperiencePreviewPath('3072', 'en'),
      development: 'true',
      published: true
    }),
    /requires development mode/
  );
});

test('Non-boolean publication value cannot authorize public rendering', () => {
  assert.throws(
    () => resolveExperienceRenderingContext({
      pathname: '/en/trip/luxor-day-trip/',
      development: true,
      published: 'true'
    }),
    /requires preview rendering context/
  );
});
