import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  validateParticipantAges
} from "../src/lib/booking-participant-ages.ts";

const catalogue = JSON.parse(
  readFileSync(
    "src/data/participant-age-config.json",
    "utf8"
  )
);

const policy =
  catalogue.experiences["11917"].policy;

const cases = [
  [2,0,0,[30,35],true],
  [1,1,0,[30,1],true],
  [1,1,0,[30,5],true],
  [1,1,0,[30,6],true],
  [1,1,0,[30,11],true],
  [1,1,0,[30,12],true],
  [1,1,0,[30,17],true],
  [2,0,0,[30,18],true],
  [2,0,0,[30,120],true],
  [2,2,0,[30,35,4,8],true],
  [1,15,0,[30,...Array(15).fill(8)],true],

  [1,0,0,[30],false],
  [0,2,0,[12,17],false],
  [2,0,0,[12,17],false],
  [2,0,0,[30,17],false],
  [1,1,0,[30,18],false],
  [1,0,1,[30,0],false],
  [1,1,0,[30,0],false],
  [2,0,0,[30,121],false],
  [1,1,0,[30,-1],false],
  [1,1,0,[30,6.5],false],
  [1,1,0,[30,"8"],false],
  [1,1,0,[30,null],false],
  [1,1,0,[30,undefined],false],
  [1,1,0,[30],false],
  [1,1,0,[30,8,9],false],
  [1,1,0,[30,NaN],false],
  [1,1,0,[30,Infinity],false],
  [1,16,0,[30,...Array(16).fill(8)],false]
];

for (const [adults,children,infants,ages,valid] of cases) {

  test(
    `Participant ages ${JSON.stringify(ages)} | A:${adults} C:${children} I:${infants}`,
    () => {

      const result = validateParticipantAges(
        policy,
        { adults, children, infants },
        ages
      );

      assert.equal(result.valid, valid);

      if (!valid) {
        assert.equal(result.participants, null);
        assert.deepEqual(result.ages, []);
      }
    }
  );
}

test("Sparse age arrays rejected", () => {
  const result = validateParticipantAges(
    policy,
    { adults: 1, children: 2, infants: 0 },
    [30, , 8]
  );

  assert.equal(result.valid, false);
});

test("Missing age information rejected", () => {
  const result = validateParticipantAges(
    policy,
    { adults: 2, children: 0, infants: 0 },
    undefined
  );

  assert.equal(result.valid, false);
});

test("Invalid policy rejected", () => {
  const result = validateParticipantAges(
    { ...policy, minimumAge: 121 },
    { adults: 2, children: 0, infants: 0 },
    [30,35]
  );

  assert.equal(result.valid, false);
});

test("Validated ages copied independently", () => {
  const ages = [30,8];

  const result = validateParticipantAges(
    policy,
    { adults: 1, children: 1, infants: 0 },
    ages
  );

  assert.equal(result.valid, true);

  ages[1] = 18;

  assert.deepEqual(result.ages, [30,8]);
});

test("Participant age collection remains inactive", () => {
  assert.equal(catalogue.enabled, false);
  assert.equal(
    catalogue.experiences["11917"].enabled,
    false
  );
});

test("Date of birth collection not required", () => {
  assert.equal(
    catalogue.experiences["11917"].collectDateOfBirth,
    false
  );
});
