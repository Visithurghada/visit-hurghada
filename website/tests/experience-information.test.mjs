import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  getExperienceInformation,
  normalizeInformationList
} from '../src/lib/experience-information.ts';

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

    test(`${id}: ${language} information integrity`, () => {

      const doc = document(id, language);
      const result = getExperienceInformation(doc);

      assert.deepEqual(
        result.importantInformation,
        doc.importantInformation
      );

      assert.deepEqual(
        result.whatToBring,
        doc.whatToBring
      );

      assert.deepEqual(result.faqs, doc.faqs);

      assert.ok(result.importantInformation.length > 0);
      assert.ok(result.whatToBring.length > 0);
      assert.ok(result.faqs.length > 0);

      for (const faq of result.faqs) {
        assert.match(faq.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
        assert.ok(faq.question.trim());
        assert.ok(faq.answer.trim());
      }

      assert.equal(
        new Set(result.faqs.map(faq => faq.id)).size,
        result.faqs.length
      );
    });
  }

  test(`${id}: bilingual information parity`, () => {

    const en = document(id, 'en');
    const de = document(id, 'de');

    assert.equal(
      en.importantInformation.length,
      de.importantInformation.length
    );

    assert.equal(
      en.whatToBring.length,
      de.whatToBring.length
    );

    assert.deepEqual(
      en.faqs.map(faq => faq.id),
      de.faqs.map(faq => faq.id)
    );
  });
}

test('Normalization preserves order', () => {

  assert.deepEqual(
    normalizeInformationList([' A ', 'B', 'A', '']),
    ['A', 'B']
  );
});

test('Empty information remains empty', () => {

  assert.deepEqual(
    getExperienceInformation({
      importantInformation: [],
      whatToBring: [],
      faqs: []
    }),
    {
      importantInformation: [],
      whatToBring: [],
      faqs: []
    }
  );
});

test('Localized section headings are available', () => {

  for (const language of ['en', 'de']) {

    const ui = getExperienceUI(language);

    for (const key of [
      'importantInformation',
      'whatToBring',
      'faq'
    ]) {
      assert.equal(typeof ui[key], 'string');
      assert.ok(ui[key].trim());
    }
  }
});

test('Complete localized content inventory', () => {

  const totals = {
    importantInformation: 0,
    whatToBring: 0,
    faqs: 0
  };

  for (const id of Object.keys(metadata)) {
    for (const language of ['en', 'de']) {

      const doc = document(id, language);

      for (const key of Object.keys(totals)) {
        totals[key] += doc[key].length;
      }
    }
  }

  assert.deepEqual(totals, {
    importantInformation: 324,
    whatToBring: 204,
    faqs: 294
  });
});
