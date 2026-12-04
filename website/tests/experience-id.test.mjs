import test from 'node:test';
import assert from 'node:assert/strict';

import {
  isLegacyExperienceId,
  isNativeExperienceId,
  isValidExperienceId,
  getExperienceOrigin
} from '../src/lib/experience-id.ts';

const legacyIds = [
  '3072',
  '11714',
  '12718',
  '1',
  '999999'
];

const nativeIds = [
  'vh-000001',
  'vh-000002',
  'vh-000100',
  'vh-999999'
];

const invalidIds = [
  '',
  '0',
  '001',
  '-1',
  '1.5',
  '1e3',
  'vh-000000',
  'vh-1',
  'vh-0000001',
  'vh-abcdef',
  'VH-000001',
  'vh-000001 ',
  ' vh-000001',
  '../11714',
  '11714/extra',
  '__proto__',
  'constructor',
  'prototype',
  11714,
  null,
  undefined,
  true,
  {},
  [],
  ['11714']
];

for (const id of legacyIds) {
  test(`Legacy identifier: ${id}`, () => {
    assert.equal(isLegacyExperienceId(id), true);
    assert.equal(isNativeExperienceId(id), false);
    assert.equal(isValidExperienceId(id), true);
    assert.equal(getExperienceOrigin(id), 'wordpress');
  });
}

for (const id of nativeIds) {
  test(`Native identifier: ${id}`, () => {
    assert.equal(isLegacyExperienceId(id), false);
    assert.equal(isNativeExperienceId(id), true);
    assert.equal(isValidExperienceId(id), true);
    assert.equal(getExperienceOrigin(id), 'native');
  });
}

for (const [index, id] of invalidIds.entries()) {
  test(`Invalid identifier ${index}: ${String(id)}`, () => {
    assert.equal(isLegacyExperienceId(id), false);
    assert.equal(isNativeExperienceId(id), false);
    assert.equal(isValidExperienceId(id), false);
    assert.equal(getExperienceOrigin(id), null);
  });
}
