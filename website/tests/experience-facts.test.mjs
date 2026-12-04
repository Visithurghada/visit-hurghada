import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  formatDuration,
  getExperienceDuration,
  getExperienceFacts
} from '../src/lib/experience-facts.ts';

import {
  getExperienceUI
} from '../src/i18n/experience-ui.ts';

const metadata = JSON.parse(
  readFileSync(
    'src/data/experiences/metadata.json',
    'utf8'
  )
).experiences;

const booking = JSON.parse(
  readFileSync(
    'src/data/booking-config.json',
    'utf8'
  )
);

const expected = {
  '3072': '18 hours',
  '11464': 'Flexible duration',
  '11535': 'Flexible duration',
  '11636': '17 hours',
  '11683': 'Flexible duration',
  '11714': '8 hours',
  '11728': '8 hours',
  '11809': 'Flexible duration',
  '11821': '7 hours',
  '11851': 'Flexible duration',
  '11857': 'Flexible duration',
  '11882': '4 hours',
  '11911': '3 nights or 7 nights',
  '11917': '4 hours',
  '12718': '4 hours on the water',
  'vh-000001': '4 hours on the water'
};

for (const [id, duration] of Object.entries(expected)) {

  test(`${id}: confirmed duration`, () => {

    assert.equal(
      getExperienceDuration(metadata[id], 'en'),
      duration
    );
  });

  for (const language of ['en', 'de']) {

    test(`${id}: valid ${language} facts`, () => {

      const facts = getExperienceFacts(
        metadata[id],
        booking[id],
        language
      );

      assert.ok(facts.length >= 4);

      assert.equal(
        new Set(facts.map(f => f.id)).size,
        facts.length
      );

      for (const fact of facts) {

        assert.ok(fact.label.trim());
        assert.ok(fact.value.trim());

        assert.doesNotMatch(
          fact.value,
          /undefined|null|NaN/
        );
      }

      assert.ok(
        facts.some(f => f.id === 'destination')
      );
    });
  }
}

function factsFor(id, language = 'en') {
  return getExperienceFacts(
    metadata[id],
    booking[id],
    language
  );
}

function value(facts, id) {
  return facts.find(f => f.id === id)?.value;
}

test('Translation keys have parity', () => {

  assert.deepEqual(
    Object.keys(getExperienceUI('en')).sort(),
    Object.keys(getExperienceUI('de')).sort()
  );
});

test('Duration formatting handles hours and minutes', () => {
  assert.equal(formatDuration(90, 'en'), '1 hour 30 minutes');
  assert.equal(formatDuration(90, 'de'), '1 Stunde 30 Minuten');
  assert.equal(formatDuration(0, 'en'), '');
  assert.equal(formatDuration(-60, 'en'), '');
  assert.equal(formatDuration(NaN, 'en'), '');
});

test('Unconfirmed duration is not advertised', () => {

  assert.equal(
    getExperienceDuration({
      ...metadata['3072'],
      durationStatus: 'unconfirmed'
    }, 'en'),
    'Duration on request'
  );
});

test('Luxor supports private and shared tours', () => {

  const facts = factsFor('3072');

  assert.equal(
    value(facts, 'tour-type'),
    'Private or shared tour'
  );

  assert.equal(
    value(facts, 'capacity'),
    'Up to 8 participants'
  );
});

test('Different mode capacities remain separate', () => {

  const config = structuredClone(booking['3072']);

  config.private.maximumGuests = 6;
  config.shared.maximumGuests = 16;

  const facts = getExperienceFacts(
    metadata['3072'],
    config,
    'en'
  );

  assert.equal(
    value(facts, 'capacity-private'),
    'Up to 6 participants'
  );

  assert.equal(
    value(facts, 'capacity-shared'),
    'Up to 16 participants'
  );

  assert.equal(
    value(facts, 'capacity'),
    undefined
  );
});

test('Unknown shared capacity does not inherit private capacity', () => {

  const config = structuredClone(booking['3072']);
  config.shared.maximumGuests = null;

  const facts = getExperienceFacts(
    metadata['3072'],
    config,
    'en'
  );

  assert.equal(
    value(facts, 'capacity-private'),
    'Up to 8 participants'
  );

  assert.equal(
    value(facts, 'capacity'),
    undefined
  );
});

test('Dolphin requires two adults and maximum six participants', () => {

  const facts = factsFor('12718');

  assert.equal(value(facts, 'minimum-adults'), '2');

  assert.equal(
    value(facts, 'capacity-private'),
    'Up to 6 participants'
  );

  assert.equal(
    value(facts, 'tour-type'),
    'Private tour'
  );
});

test('Native Orange Bay has identical capacity rules', () => {

  const facts = factsFor('vh-000001');

  assert.equal(value(facts, 'minimum-adults'), '2');

  assert.equal(
    value(facts, 'capacity-private'),
    'Up to 6 participants'
  );
});

test('Mini Egypt Park activity duration is separate', () => {

  const facts = factsFor('11917');

  assert.equal(value(facts, 'duration'), '4 hours');

  assert.equal(
    value(facts, 'activity-duration'),
    '2 hours'
  );

  assert.equal(
    value(facts, 'minimum-adults'),
    undefined
  );
});

test('Quad riding duration is not total tour duration', () => {

  for (const id of ['11851', '11857']) {

    const facts = factsFor(id);

    assert.equal(
      value(facts, 'duration'),
      'Flexible duration'
    );

    assert.equal(
      value(facts, 'activity-duration'),
      '3 hours'
    );
  }
});

test('Liveaboard has departure-dependent capacity', () => {

  const facts = factsFor('11911');

  assert.equal(
    value(facts, 'tour-type'),
    'Available on request'
  );

  assert.equal(
    value(facts, 'capacity'),
    'Depends on departure'
  );
});

test('German duration and destination translations', () => {

  assert.equal(
    value(factsFor('12718', 'de'), 'duration'),
    '4 Stunden auf dem Wasser'
  );

  assert.equal(
    value(factsFor('11636', 'de'), 'destination'),
    'Kairo'
  );

  assert.equal(
    value(factsFor('11911', 'de'), 'destination'),
    'Rotes Meer'
  );

  assert.equal(
    value(factsFor('11911', 'de'), 'duration'),
    '3 Nächte oder 7 Nächte'
  );
});
