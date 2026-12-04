import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  getExperienceServices,
  normalizeServiceList
} from '../src/lib/experience-services.ts';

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

  for (const language of ['en', 'de']) {

    test(`${id}: ${language} service integrity`, () => {

      const doc = document(id, language);

      const services = getExperienceServices(
        doc,
        metadata[id].inquiryOnly === true
      );

      assert.deepEqual(
        services.general.included,
        normalizeServiceList(doc.included)
      );

      assert.deepEqual(
        services.general.excluded,
        normalizeServiceList(doc.excluded)
      );

      assert.equal(services.hasServices, true);

      for (const group of services.modes) {

        assert.ok(
          ['private', 'shared'].includes(group.mode)
        );

        assert.deepEqual(
          group.included,
          normalizeServiceList(
            doc.modeSpecificServices[group.mode].included
          )
        );

        assert.deepEqual(
          group.excluded,
          normalizeServiceList(
            doc.modeSpecificServices[group.mode].excluded
          )
        );
      }
    });
  }

  test(`${id}: bilingual service structure`, () => {

    const en = document(id, 'en');
    const de = document(id, 'de');

    assert.equal(
      en.included.length,
      de.included.length
    );

    assert.equal(
      en.excluded.length,
      de.excluded.length
    );

    assert.deepEqual(
      Object.keys(en.modeSpecificServices ?? {}).sort(),
      Object.keys(de.modeSpecificServices ?? {}).sort()
    );

    for (const mode of Object.keys(
      en.modeSpecificServices ?? {}
    )) {

      for (const key of ['included', 'excluded']) {

        assert.equal(
          en.modeSpecificServices[mode][key].length,
          de.modeSpecificServices[mode][key].length
        );
      }
    }
  });
}

test('Service normalization preserves order', () => {

  assert.deepEqual(
    normalizeServiceList([' A ', 'B', 'A', '']),
    ['A', 'B']
  );
});

test('Luxor retains mode-specific services', () => {

  for (const language of ['en', 'de']) {

    const result = getExperienceServices(
      document('3072', language),
      false
    );

    assert.ok(
      result.modes.some(
        group => group.mode === 'private'
      )
    );
  }
});

test('Liveaboard services remain departure-specific', () => {

  for (const language of ['en', 'de']) {

    const result = getExperienceServices(
      document('11911', language),
      true
    );

    assert.equal(result.departureSpecific, true);
    assert.deepEqual(result.general.included, []);
    assert.deepEqual(result.general.excluded, []);
  }
});

test('Service labels have bilingual parity', () => {

  assert.deepEqual(
    Object.keys(getExperienceUI('en')).sort(),
    Object.keys(getExperienceUI('de')).sort()
  );
});
