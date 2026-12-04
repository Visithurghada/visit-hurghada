import test from 'node:test';
import assert from 'node:assert/strict';

import config from '../src/data/experience-recommendations.json' with { type: 'json' };
import routes from '../src/data/experience-routes.json' with { type: 'json' };

const entries = config.experiences;
const ids = Object.keys(entries);
const incoming = new Map(ids.map(id => [id, 0]));

for (const [source, entry] of Object.entries(entries)) {
  for (const target of [
    ...entry.similar,
    ...entry.complementary
  ]) {
    incoming.set(target, (incoming.get(target) ?? 0) + 1);
  }
}

test('Every experience has recommendation configuration', () => {
  assert.deepEqual(
    [...ids].sort(),
    Object.keys(routes).sort()
  );
});

for (const id of ids) {

  test(`${id}: incoming recommendation coverage`, () => {
    assert.ok(incoming.get(id) >= 1);
  });

  test(`${id}: localized route integrity`, () => {
    for (const language of ['en', 'de']) {
      assert.match(
        routes[id][language],
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/
      );
    }
  });

  test(`${id}: outgoing link integrity`, () => {
    const entry = entries[id];

    const targets = [
      ...entry.similar,
      ...entry.complementary
    ];

    assert.ok(entry.similar.length <= config.limits.similar);
    assert.ok(
      entry.complementary.length <= config.limits.complementary
    );

    assert.ok(targets.length <= config.limits.maximumTotal);
    assert.equal(new Set(targets).size, targets.length);
    assert.ok(!targets.includes(id));

    for (const target of targets) {
      assert.ok(Object.hasOwn(routes, target));
    }
  });
}

for (const language of ['en', 'de']) {

  test(`${language}: unique localized experience URLs`, () => {

    const paths = Object.values(routes).map(
      route => `/${language}/trip/${route[language]}/`
    );

    assert.equal(new Set(paths).size, paths.length);
  });
}

test('Liveaboard receives relevant marine recommendations', () => {
  assert.ok(entries['11683'].similar.includes('11911'));
  assert.ok(entries['12718'].similar.includes('11911'));
});

test('Production publication protection remains enabled', () => {
  assert.equal(config.publication.requirePublishedExperience, true);
  assert.equal(config.publication.requireLocalizedContent, true);
});

test('Recommendation SEO does not require tracking', () => {
  assert.equal(config.trackingRequired, false);
  assert.equal(config.personalizationEnabled, false);
});
