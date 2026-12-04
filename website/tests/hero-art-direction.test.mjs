import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';

import {
  HERO_SOURCE,
  HERO_ART_DIRECTION_QUALITY,
  HERO_ART_DIRECTION,
  getHeroCrop,
  getHeroWidths
} from '../src/lib/hero-art-direction.mjs';

test('Hero configuration', () => {
  assert.equal(
    HERO_SOURCE,
    '/images/hurghada-hero.jpg'
  );

  assert.equal(HERO_ART_DIRECTION_QUALITY, 80);

  assert.deepEqual(
    HERO_ART_DIRECTION.map(
      profile => profile.name
    ),
    ['mobile', 'tablet']
  );
});

test('Mobile crop matches approved geometry', () => {
  assert.deepEqual(
    getHeroCrop(
      1600,
      763,
      HERO_ART_DIRECTION[0]
    ),
    {
      left: 831,
      top: 0,
      width: 492,
      height: 763
    }
  );
});

test('Tablet crop matches approved geometry', () => {
  assert.deepEqual(
    getHeroCrop(
      1600,
      763,
      HERO_ART_DIRECTION[1]
    ),
    {
      left: 564,
      top: 0,
      width: 795,
      height: 763
    }
  );
});

for (const profile of HERO_ART_DIRECTION) {
  test(`${profile.name}: valid source bounds`, () => {
    for (const [width, height] of [
      [1600, 763],
      [800, 600],
      [600, 800],
      [4000, 2000],
      [320, 240]
    ]) {
      const crop = getHeroCrop(
        width,
        height,
        profile
      );

      assert.ok(crop.left >= 0);
      assert.ok(crop.top >= 0);
      assert.ok(crop.width > 0);
      assert.ok(crop.height > 0);

      assert.ok(
        crop.left + crop.width <= width
      );

      assert.ok(
        crop.top + crop.height <= height
      );

      const widths = getHeroWidths(
        crop.width,
        profile.widths
      );

      assert.ok(widths.length > 0);

      assert.ok(
        widths.every(
          value => value <= crop.width
        )
      );
    }
  });

  test(`${profile.name}: actual image extraction`, async () => {
    const source = `public${HERO_SOURCE}`;

    const metadata = await sharp(source).metadata();

    const crop = getHeroCrop(
      metadata.width,
      metadata.height,
      profile
    );

    const { info } = await sharp(source)
      .extract(crop)
      .webp({
        quality: HERO_ART_DIRECTION_QUALITY,
        effort: 4
      })
      .toBuffer({
        resolveWithObject: true
      });

    assert.equal(info.width, crop.width);
    assert.equal(info.height, crop.height);
    assert.equal(info.format, 'webp');
  });
}

test('Responsive widths are capped and deduplicated', () => {
  assert.deepEqual(
    getHeroWidths(
      350,
      [640, 320, 400, 320]
    ),
    [320, 350]
  );
});

test('Invalid geometry is rejected', () => {
  for (const width of [
    0, -1, NaN, Infinity, 1.5
  ]) {
    assert.throws(
      () => getHeroCrop(
        width,
        763,
        HERO_ART_DIRECTION[0]
      ),
      TypeError
    );
  }
});

test('Invalid responsive widths are rejected', () => {
  for (const widths of [
    [],
    [0],
    [-1],
    [NaN],
    [Infinity],
    [1.5]
  ]) {
    assert.throws(
      () => getHeroWidths(492, widths),
      TypeError
    );
  }
});
