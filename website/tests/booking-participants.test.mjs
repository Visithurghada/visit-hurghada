import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  getMinimumAdults
} from "../src/lib/booking-participants.ts";

const catalogue = JSON.parse(
  readFileSync(
    new URL(
      "../src/data/booking-config.json",
      import.meta.url
    ),
    "utf8"
  )
);

const twoAdultExperiences = [
  "12718",
  "vh-000001"
];

for (const [id, config] of Object.entries(catalogue)) {
  test(`Participant minimum: ${id}`, () => {
    assert.equal(
      getMinimumAdults(config),
      twoAdultExperiences.includes(id) ? 2 : 1
    );
  });
}

test("Missing participant rules defaults to one adult", () => {
  assert.equal(getMinimumAdults({}), 1);
});

for (const minimumAdults of [
  undefined,
  null,
  0,
  -1,
  1.5,
  NaN,
  Infinity,
  "2",
  true
]) {
  test(`Invalid minimum: ${String(minimumAdults)}`, () => {
    assert.equal(
      getMinimumAdults({
        participantRules: { minimumAdults }
      }),
      1
    );
  });
}

for (const minimumAdults of [1, 2, 3, 4, 5, 6]) {
  test(`Configured minimum: ${minimumAdults}`, () => {
    assert.equal(
      getMinimumAdults({
        participantRules: { minimumAdults }
      }),
      minimumAdults
    );
  });
}
