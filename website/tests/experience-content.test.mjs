import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  validateExperienceContent
} from '../src/i18n/experience-content-validation.ts';

const root = new URL(
  '../src/data/experiences/',
  import.meta.url
);

function readJSON(path) {
  return JSON.parse(
    fs.readFileSync(new URL(path, root), 'utf8')
  );
}

const metadata = readJSON('metadata.json').experiences;

const draft = {
  schemaVersion: 1,
  experienceId: '3072',
  language: 'en',
  version: '1.0.0',
  status: 'draft',
  title: 'Test experience',
  shortDescription: '',
  overview: [],
  highlights: [],
  itinerary: [],
  included: [],
  excluded: [],
  importantInformation: [],
  whatToBring: [],
  faqs: [],
  imageAlt: '',
  seo: {
    title: '',
    description: ''
  }
};

const completed = {
  ...draft,
  shortDescription: 'Test description.',
  overview: ['Test overview.'],
  highlights: ['Test highlight.'],
  importantInformation: ['Test information.'],
  imageAlt: 'Test image.',
  seo: {
    title: 'Test SEO title',
    description: 'Test SEO description.'
  }
};

function validate(content, approved = false) {
  return validateExperienceContent(
    content,
    '3072',
    'en',
    approved
  );
}

test('Metadata contains all 16 experiences', () => {
  assert.equal(Object.keys(metadata).length, 16);
});

for (const id of Object.keys(metadata)) {
  for (const language of ['en', 'de']) {

    test(`Content integrity: ${id} ${language}`, () => {

      const content = readJSON(
        `${language}/${id}.json`
      );

      const result = validateExperienceContent(
        content,
        id,
        language,
        metadata[id].publicationApproved
      );

      assert.equal(
        result.valid,
        true,
        JSON.stringify(result.errors)
      );

      if (!metadata[id].publicationApproved) {
        assert.equal(result.publishable, false);
      }
    });
  }
}

test('Empty draft is structurally valid', () => {
  assert.equal(validate(draft).valid, true);
});

test('Empty draft is incomplete', () => {
  assert.equal(validate(draft).complete, false);
});

test('Completed content is recognized', () => {
  assert.equal(validate(completed).complete, true);
});

for (const status of [
  'draft',
  'reviewed',
  'published'
]) {
  for (const approved of [true, false]) {

    test(`Publication: ${status}, approved=${approved}`, () => {

      const result = validate({
        ...completed,
        status
      }, approved);

      assert.equal(
        result.publishable,
        status === 'published' && approved
      );
    });
  }
}

for (const value of [
  null,
  undefined,
  [],
  '',
  123,
  true
]) {
  test(`Invalid root object: ${String(value)}`, () => {
    assert.equal(validate(value).valid, false);
  });
}

const invalidFields = {
  schemaVersion: [0, 2, '1', null],
  experienceId: ['9999', 3072, '', null],
  language: ['de', 'fr', 'EN', null],
  version: ['', '1.0', 'invalid', 1, null],
  status: [
    '',
    'approved',
    'PUBLISHED',
    ['draft'],
    null
  ],
  title: ['', '   ', null, 123],
  shortDescription: [null, 123, []],
  imageAlt: [null, 123, []],
  seo: [null, [], '', {}]
};

for (const [field, values] of Object.entries(invalidFields)) {

  for (const value of values) {

    test(`Invalid ${field}: ${JSON.stringify(value)}`, () => {

      const result = validate({
        ...completed,
        [field]: value
      }, true);

      assert.equal(result.valid, false);
      assert.equal(result.publishable, false);
    });
  }
}

for (const field of [
  'overview',
  'highlights',
  'included',
  'excluded',
  'importantInformation',
  'whatToBring'
]) {

  for (const value of [
    null,
    'text',
    [123],
    [''],
    ['   '],
    [{}]
  ]) {

    test(`Malformed ${field}: ${JSON.stringify(value)}`, () => {

      assert.equal(
        validate({
          ...completed,
          [field]: value
        }).valid,
        false
      );
    });
  }
}

for (const field of [
  'shortDescription',
  'imageAlt',
  'overview',
  'highlights',
  'importantInformation'
]) {

  test(`Missing required content: ${field}`, () => {

    const result = validate({
      ...completed,
      status: 'published',
      [field]: Array.isArray(completed[field])
        ? []
        : ''
    }, true);

    assert.equal(result.valid, true);
    assert.equal(result.complete, false);
    assert.equal(result.publishable, false);
    assert.ok(result.missingContent.includes(field));
  });
}

for (const field of ['title', 'description']) {

  test(`Missing SEO content: ${field}`, () => {

    const result = validate({
      ...completed,
      status: 'published',
      seo: {
        ...completed.seo,
        [field]: ''
      }
    }, true);

    assert.equal(result.complete, false);
    assert.equal(result.publishable, false);
  });
}

for (const field of ['itinerary', 'faqs']) {

  const item = field === 'itinerary'
    ? {
        id: 'test-item',
        title: 'Test title',
        description: 'Test description'
      }
    : {
        id: 'test-item',
        question: 'Test question?',
        answer: 'Test answer'
      };

  test(`Valid structured items: ${field}`, () => {
    assert.equal(
      validate({
        ...completed,
        [field]: [item]
      }).valid,
      true
    );
  });

  test(`Duplicate IDs: ${field}`, () => {
    assert.equal(
      validate({
        ...completed,
        [field]: [item, item]
      }).valid,
      false
    );
  });

  for (const id of [
    '',
    'INVALID',
    'invalid id',
    '../test',
    null,
    123
  ]) {

    test(`Invalid ${field} ID: ${String(id)}`, () => {

      assert.equal(
        validate({
          ...completed,
          [field]: [{...item, id}]
        }).valid,
        false
      );
    });
  }

  for (const value of [
    null,
    {},
    [null],
    [{}]
  ]) {

    test(`Malformed ${field}: ${JSON.stringify(value)}`, () => {

      assert.equal(
        validate({
          ...completed,
          [field]: value
        }).valid,
        false
      );
    });
  }
}

test('Optional content collections may remain empty', () => {
  assert.equal(validate(completed).complete, true);
});

test('Incomplete published content is blocked', () => {
  assert.equal(
    validate({
      ...draft,
      status: 'published'
    }, true).publishable,
    false
  );
});

test('Non-boolean approval cannot enable publication', () => {
  assert.equal(
    validate({
      ...completed,
      status: 'published'
    }, 'true').publishable,
    false
  );
});

test('Native experience metadata is correctly registered', () => {
  const entry = metadata['vh-000001'];

  assert.equal(entry.origin, 'native');
  assert.equal(entry.durationMinutes, 240);
  assert.equal(entry.durationScope, 'on-water');
  assert.equal(entry.durationStatus, 'confirmed');
  assert.equal(entry.publicationApproved, false);
});

test('Native experience content accepts native identifiers', () => {
  const result = validateExperienceContent(
    {
      ...completed,
      experienceId: 'vh-000001'
    },
    'vh-000001',
    'en'
  );

  assert.equal(result.valid, true);
  assert.equal(result.complete, true);
  assert.equal(result.publishable, false);
});

test('Native experience content rejects mismatched identifiers', () => {
  const result = validateExperienceContent(
    {
      ...completed,
      experienceId: 'vh-000002'
    },
    'vh-000001',
    'en'
  );

  assert.equal(result.valid, false);
  assert.equal(result.publishable, false);
});

test('Native experience content rejects malformed identifiers', () => {
  const result = validateExperienceContent(
    {
      ...completed,
      experienceId: 'vh-000000'
    },
    'vh-000000',
    'en'
  );

  assert.equal(result.valid, false);
});
