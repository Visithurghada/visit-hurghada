import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  getExperienceUI
} from '../src/i18n/experience-ui.ts';

function load(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

const root = 'src/data/experiences';

const metadata = load(
  `${root}/metadata.json`
).experiences;

function document(id, language) {
  return load(`${root}/${language}/${id}.json`);
}

for (const id of Object.keys(metadata)) {

  test(`${id}: bilingual itinerary parity`, () => {

    const en = document(id, 'en').itinerary;
    const de = document(id, 'de').itinerary;

    assert.deepEqual(
      en.map(stop => stop.id),
      de.map(stop => stop.id)
    );
  });

  for (const language of ['en', 'de']) {

    test(`${id}: valid ${language} itinerary`, () => {

      const itinerary =
        document(id, language).itinerary;

      assert.ok(Array.isArray(itinerary));

      if (!metadata[id].inquiryOnly) {
        assert.ok(itinerary.length > 0);
      }

      assert.equal(
        new Set(itinerary.map(stop => stop.id)).size,
        itinerary.length
      );

      for (const stop of itinerary) {

        assert.equal(typeof stop.id, 'string');
        assert.equal(typeof stop.title, 'string');
        assert.equal(typeof stop.description, 'string');

        assert.ok(stop.id.trim());
        assert.ok(stop.title.trim());
        assert.ok(stop.description.trim());

        assert.match(
          stop.id,
          /^[a-z0-9]+(?:-[a-z0-9]+)*$/
        );
      }
    });
  }
}

test('Liveaboard does not invent a fixed itinerary', () => {

  assert.equal(metadata['11911'].inquiryOnly, true);

  for (const language of ['en', 'de']) {

    assert.deepEqual(
      document('11911', language).itinerary,
      []
    );
  }
});

test('All itinerary interface labels are translated', () => {

  const keys = [
    'itineraryEyebrow',
    'itineraryHeading',
    'itineraryStop',
    'itineraryStops',
    'itineraryNotice',
    'itineraryOnRequest',
    'itineraryOnRequestDescription'
  ];

  for (const language of ['en', 'de']) {

    const ui = getExperienceUI(language);

    for (const key of keys) {
      assert.equal(typeof ui[key], 'string');
      assert.ok(ui[key].trim());
    }
  }
});
