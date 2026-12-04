import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  isSafeImagePath,
  getImageEntry,
  getImageVariant,
  getResponsiveImage
} from '../src/lib/responsive-images.ts';

const manifest = JSON.parse(
  readFileSync(
    'src/data/image-manifest.json',
    'utf8'
  )
);

for (const [src, entry] of Object.entries(
  manifest.images
)) {
  test(`${src}: manifest lookup`, () => {
    assert.deepEqual(
      getImageEntry(src),
      entry
    );
  });

  for (const width of [
    128, 200, 320, 400, 480, 640, 768, 960,
    1280, 1440, 1920, 4000
  ]) {
    test(`${src}: variant for ${width}px`, () => {
      const expected =
        entry.variants.find(
          item => item.width >= width
        ) ?? entry.variants.at(-1);

      const actual = getImageVariant(
        src,
        width
      );

      assert.deepEqual(actual, expected);
      assert.ok(actual.width <= entry.width);
      assert.ok(actual.height <= entry.height);
    });
  }

  test(`${src}: responsive attributes`, () => {
    const result = getResponsiveImage(src);

    assert.equal(result.optimized, true);

    assert.equal(
      result.srcset,
      entry.variants
        .map(
          item => `${item.src} ${item.width}w`
        )
        .join(', ')
    );

    const fallback = getImageVariant(src, 640);

    assert.equal(result.src, fallback.src);
    assert.equal(result.width, fallback.width);
    assert.equal(result.height, fallback.height);
  });
}

test('Unregistered local image uses original', () => {
  const src = '/images/tours/future-tour.jpg';

  assert.deepEqual(
    getResponsiveImage(src),
    {
      src,
      srcset: null,
      width: null,
      height: null,
      optimized: false
    }
  );
});

for (const src of [
  '',
  '../image.jpg',
  '/images/../image.jpg',
  '/images//image.jpg',
  '/images/test.svg',
  'https://example.com/image.jpg',
  '//example.com/image.jpg',
  '/images/test.jpg?x=1',
  '/images/test.jpg#fragment',
  'javascript:alert(1)',
  'constructor',
  '__proto__'
]) {
  test(`Unsafe path rejected: ${src}`, () => {
    assert.equal(isSafeImagePath(src), false);
    assert.equal(getImageEntry(src), null);
    assert.equal(getResponsiveImage(src), null);
  });
}

for (const width of [
  0, -1, NaN, Infinity, -Infinity
]) {
  test(`Invalid requested width: ${width}`, () => {
    assert.equal(
      getImageVariant(
        '/images/hurghada-hero.jpg',
        width
      ),
      null
    );
  });
}
