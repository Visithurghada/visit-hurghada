import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  getFullscreenImage
} from '../src/lib/fullscreen-images.ts';

const manifest = JSON.parse(
  readFileSync(
    'src/data/image-manifest.json',
    'utf8'
  )
);

for (const [src, entry] of Object.entries(
  manifest.images
)) {

  test(`${src}: fullscreen image available`, () => {
    const result = getFullscreenImage(src);

    assert.ok(result);
    assert.ok(result.src);
    assert.ok(result.srcset);
  });

  test(`${src}: original dimensions preserved`, () => {
    const result = getFullscreenImage(src);

    assert.equal(result.width, entry.width);
    assert.equal(result.height, entry.height);
  });

  test(`${src}: maximum resolution available`, () => {
    const result = getFullscreenImage(src);

    const widths = result.srcset
      .split(', ')
      .map(candidate =>
        Number(candidate.split(' ').at(-1).replace('w', ''))
      );

    assert.equal(
      Math.max(...widths),
      entry.width
    );

    assert.equal(
      new Set(widths).size,
      widths.length
    );

    assert.deepEqual(
      widths,
      [...widths].sort((a, b) => a - b)
    );
  });

  test(`${src}: responsive fallback registered`, () => {
    const result = getFullscreenImage(src);

    assert.ok(
      entry.variants.some(
        variant => variant.src === result.src
      )
    );
  });

  test(`${src}: original candidate when required`, () => {
    const result = getFullscreenImage(src);
    const largest = entry.variants.at(-1);

    if (entry.width > largest.width) {
      assert.ok(
        result.srcset.includes(
          `${src} ${entry.width}w`
        )
      );
    } else {
      assert.ok(
        !result.srcset
          .split(', ')
          .includes(`${src} ${entry.width}w`)
      );
    }
  });
}

test('Unregistered local image fallback', () => {
  const src = '/images/tours/future-tour.jpg';

  assert.deepEqual(
    getFullscreenImage(src),
    {
      src,
      srcset: null,
      width: null,
      height: null
    }
  );
});

for (const src of [
  '',
  '../image.jpg',
  '/images/../image.jpg',
  '/images//image.jpg',
  'https://example.com/image.jpg',
  '//example.com/image.jpg',
  'javascript:alert(1)',
  '/images/test.svg',
  '/images/test.jpg?x=1',
  '/images/test.jpg#fragment'
]) {
  test(`Unsafe fullscreen path rejected: ${src}`, () => {
    assert.equal(
      getFullscreenImage(src),
      null
    );
  });
}
