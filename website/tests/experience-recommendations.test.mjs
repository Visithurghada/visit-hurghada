import test from 'node:test';
import assert from 'node:assert/strict';

import metadata from '../src/data/experiences/metadata.json' with { type: 'json' };

import config from '../src/data/experience-recommendations.json' with { type: 'json' };

import {
  getExperienceRecommendations
} from '../src/lib/experience-recommendations.ts';

const ids = Object.keys(metadata.experiences);

function catalogue(language = 'en', published = true) {

  return ids.map(id => ({
    id,
    language,
    published,
    metadata: structuredClone(
      metadata.experiences[id]
    )
  }));
}

function find(items, id) {
  return items.find(item => item.id === id);
}

function flatten(result) {
  return [
    ...result.similar,
    ...result.complementary
  ];
}

for (const language of ['en', 'de']) {

  for (const id of ids) {

    test(`${language}/${id}: editorial recommendations`, () => {

      const items = catalogue(language);
      const source = find(items, id);

      const result =
        getExperienceRecommendations(source, items);

      assert.equal(result.similar.length, 3);
      assert.equal(result.complementary.length, 3);

      assert.deepEqual(
        result.similar.map(item => item.experienceId),
        config.experiences[id].similar
      );

      assert.deepEqual(
        result.complementary.map(item => item.experienceId),
        config.experiences[id].complementary
      );

      const all = flatten(result);
      const targets = all.map(item => item.experienceId);

      assert.equal(new Set(targets).size, 6);
      assert.ok(!targets.includes(id));
      assert.ok(all.every(item => item.editorial));
      assert.ok(all.every(item => item.score >= 100));
    });

    test(`${language}/${id}: unpublished catalogue blocked`, () => {

      const items = catalogue(language, false);

      assert.deepEqual(
        getExperienceRecommendations(
          find(items, id),
          items
        ),
        {
          similar: [],
          complementary: []
        }
      );
    });

    test(`${language}/${id}: development preview`, () => {

      const items = catalogue(language, false);

      const result =
        getExperienceRecommendations(
          find(items, id),
          items,
          { preview: true }
        );

      assert.equal(flatten(result).length, 6);
    });
  }
}

test('Unpublished targets excluded from production', () => {

  const items = catalogue();

  find(items, '11636').published = false;

  const result = getExperienceRecommendations(
    find(items, '3072'),
    items
  );

  assert.ok(
    !flatten(result).some(
      item => item.experienceId === '11636'
    )
  );
});

test('Recommendations preserve language', () => {

  const items = catalogue();

  find(items, '11636').language = 'de';

  const result = getExperienceRecommendations(
    find(items, '3072'),
    items
  );

  assert.ok(
    !flatten(result).some(
      item => item.experienceId === '11636'
    )
  );
});

test('Duplicate candidates cannot create duplicate cards', () => {

  const items = catalogue();

  const result = getExperienceRecommendations(
    find(items, '3072'),
    [...items, ...items, ...items]
  );

  const targets = flatten(result).map(
    item => item.experienceId
  );

  assert.equal(targets.length, 6);
  assert.equal(new Set(targets).size, 6);
});

test('Unknown candidates are excluded', () => {

  const items = catalogue();

  items.push({
    ...structuredClone(items[0]),
    id: '999999'
  });

  const result = getExperienceRecommendations(
    find(items, '3072'),
    items
  );

  assert.ok(
    !flatten(result).some(
      item => item.experienceId === '999999'
    )
  );
});

test('Unknown source produces no recommendations', () => {

  const items = catalogue();

  const source = {
    ...items[0],
    id: '999999'
  };

  assert.equal(
    flatten(
      getExperienceRecommendations(source, items)
    ).length,
    0
  );
});

test('Empty candidate catalogue is supported', () => {

  const items = catalogue();

  assert.equal(
    flatten(
      getExperienceRecommendations(items[0], [])
    ).length,
    0
  );
});

test('Disabled recommendations produce no results', () => {

  const items = catalogue();
  const custom = structuredClone(config);

  custom.enabled = false;

  assert.equal(
    flatten(
      getExperienceRecommendations(
        items[0],
        items,
        { config: custom }
      )
    ).length,
    0
  );
});

test('Development preview can be disabled', () => {

  const items = catalogue('en', false);
  const custom = structuredClone(config);

  custom.publication.allowDevelopmentPreviews = false;

  assert.equal(
    flatten(
      getExperienceRecommendations(
        items[0],
        items,
        {
          preview: true,
          config: custom
        }
      )
    ).length,
    0
  );
});

test('Similar fallback remains contextually relevant', () => {

  const items = catalogue();
  const custom = structuredClone(config);

  custom.experiences['11714'].similar = [];

  const result = getExperienceRecommendations(
    find(items, '11714'),
    items,
    { config: custom }
  );

  assert.equal(result.similar.length, 3);

  assert.ok(
    result.similar.every(item =>
      custom.groups.marine.includes(item.experienceId)
    )
  );

  assert.ok(
    result.similar.every(item => !item.editorial)
  );
});

test('Complementary fallback excludes the source group', () => {

  const items = catalogue();
  const custom = structuredClone(config);

  custom.experiences['11714'].complementary = [];

  const result = getExperienceRecommendations(
    find(items, '11714'),
    items,
    { config: custom }
  );

  assert.equal(result.complementary.length, 3);

  assert.ok(
    result.complementary.every(item =>
      !custom.groups.marine.includes(item.experienceId)
    )
  );
});

test('Editorial targets are reserved before fallback', () => {

  const items = catalogue();
  const custom = structuredClone(config);

  custom.experiences['11714'].similar = [];

  custom.experiences['11714'].complementary = [
    '11728'
  ];

  const result = getExperienceRecommendations(
    find(items, '11714'),
    items,
    { config: custom }
  );

  assert.equal(
    result.complementary[0].experienceId,
    '11728'
  );

  assert.ok(
    !result.similar.some(
      item => item.experienceId === '11728'
    )
  );
});

test('Fallback ordering is deterministic', () => {

  const items = catalogue();
  const custom = structuredClone(config);

  custom.experiences['11714'].similar = [];
  custom.experiences['11714'].complementary = [];

  const source = find(items, '11714');

  assert.deepEqual(
    getExperienceRecommendations(
      source,
      items,
      { config: custom }
    ),
    getExperienceRecommendations(
      source,
      [...items].reverse(),
      { config: custom }
    )
  );
});

test('Total recommendation limit is respected', () => {

  const items = catalogue();
  const custom = structuredClone(config);

  custom.limits.maximumTotal = 2;

  assert.equal(
    flatten(
      getExperienceRecommendations(
        items[0],
        items,
        { config: custom }
      )
    ).length,
    2
  );
});

test('Section recommendation limits are respected', () => {

  const items = catalogue();
  const custom = structuredClone(config);

  custom.limits.similar = 1;
  custom.limits.complementary = 2;

  const result = getExperienceRecommendations(
    items[0],
    items,
    { config: custom }
  );

  assert.equal(result.similar.length, 1);
  assert.equal(result.complementary.length, 2);
});

test('Recommendation engine does not mutate inputs', () => {

  const items = catalogue();
  const custom = structuredClone(config);

  const originalItems = structuredClone(items);
  const originalConfig = structuredClone(custom);

  getExperienceRecommendations(
    items[0],
    items,
    { config: custom }
  );

  assert.deepEqual(items, originalItems);
  assert.deepEqual(custom, originalConfig);
});

for (const language of ['en', 'de']) {

  for (const id of ids) {

    for (const percentage of [0, 25, 50, 75, 100]) {

      test(
        `${language}/${id}: ${percentage}% mixed publication`,
        () => {

          const items = catalogue(language, false);

          const targets = items.filter(
            item => item.id !== id
          );

          const count = Math.floor(
            targets.length * percentage / 100
          );

          for (const item of targets.slice(0, count)) {
            item.published = true;
          }

          const source = find(items, id);
          source.published = true;

          const original = structuredClone(items);

          const result = getExperienceRecommendations(
            source,
            items
          );

          const recommendations = flatten(result);

          const recommendedIds = recommendations.map(
            item => item.experienceId
          );

          assert.ok(
            recommendations.every(item =>
              find(items, item.experienceId)?.published === true
            )
          );

          assert.ok(
            recommendations.every(item =>
              find(items, item.experienceId)?.language === language
            )
          );

          assert.ok(!recommendedIds.includes(id));

          assert.equal(
            new Set(recommendedIds).size,
            recommendedIds.length
          );

          assert.ok(
            result.similar.length <= config.limits.similar
          );

          assert.ok(
            result.complementary.length <=
              config.limits.complementary
          );

          assert.ok(
            recommendations.length <= config.limits.maximumTotal
          );

          assert.ok(recommendations.length <= count);

          if (count === 0) {
            assert.equal(recommendations.length, 0);
          }

          if (percentage === 100) {
            assert.equal(recommendations.length, 6);
          }

          assert.deepEqual(items, original);
        }
      );
    }
  }

  test(`${language}: unpublished source with published targets`, () => {

    const items = catalogue(language, true);

    const source = find(items, '3072');

    source.published = false;

    assert.deepEqual(
      getExperienceRecommendations(source, items),
      {
        similar: [],
        complementary: []
      }
    );
  });

  test(`${language}: mixed catalogue development preview`, () => {

    const items = catalogue(language, false);

    const source = find(items, '3072');

    find(items, '11636').published = true;

    const result = getExperienceRecommendations(
      source,
      items,
      { preview: true }
    );

    assert.equal(flatten(result).length, 6);
  });

  test(`${language}: single published editorial target`, () => {

    const items = catalogue(language, false);

    const source = find(items, '3072');

    source.published = true;

    const targetId = config.experiences['3072'].similar[0];

    find(items, targetId).published = true;

    const result = getExperienceRecommendations(
      source,
      items
    );

    assert.equal(flatten(result).length, 1);

    assert.equal(
      result.similar[0].experienceId,
      targetId
    );

    assert.equal(result.similar[0].editorial, true);

    assert.equal(result.complementary.length, 0);
  });
}
