import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  calculateAgePricing
} from "../src/lib/booking-age-pricing.ts";

const catalogue = JSON.parse(
  readFileSync(
    "src/data/age-pricing-config.json",
    "utf8"
  )
);

const item =
  catalogue.experiences["11917"].items[0];

const config = item.pricing;

const cases = [
  [[30, 35], 60],
  [[30, 8], 45],
  [[30, 3], 30],
  [[30, 35, 6, 11], 90],
  [[30, 35, 1, 5], 60],
  [[30, 12], 60],
  [[30, 17], 60],
  [[30, 18], 60],
  [[30, 5], 30],
  [[30, 6], 45],
  [[30, 11], 45],
  [[30, 12], 60],
  [[30, 1], 30],
  [[30, 120], 60],
  [[30, 1, 5, 6, 11, 12], 90],
  [Array(16).fill(30), 480],
  [[30, ...Array(15).fill(3)], 30],
  [[30, ...Array(15).fill(8)], 255]
];

for (const [ages, expected] of cases) {

  test(`Admission ages ${ages.join(",")} = EUR ${expected}`, () => {

    const result = calculateAgePricing(config, ages);

    assert.equal(result.valid, true);
    assert.equal(result.total, expected);
    assert.equal(result.currency, "EUR");

    assert.equal(
      result.participantCount,
      ages.length
    );

    assert.equal(
      result.lines.reduce(
        (sum, line) => sum + line.quantity,
        0
      ),
      ages.length
    );
  });
}

const invalidCases = [
  [],
  [30],
  [30, 0],
  [30, -1],
  [30, 121],
  [30, 5.5],
  [30, "8"],
  [30, null],
  [30, NaN],
  [30, Infinity],
  [12, 17],
  [6, 11],
  [1, 5],
  Array(17).fill(30)
];

for (const ages of invalidCases) {

  test(`Invalid age selection ${JSON.stringify(ages)}`, () => {

    const result = calculateAgePricing(config, ages);

    assert.equal(result.valid, false);
    assert.equal(result.total, null);
    assert.deepEqual(result.lines, []);
  });
}

test("Free admission retains participant quantity", () => {

  const result = calculateAgePricing(config, [30, 3, 5]);

  const line = result.lines.find(
    entry => entry.id === "young-child"
  );

  assert.equal(line.quantity, 2);
  assert.equal(line.unitPrice, 0);
  assert.equal(line.subtotal, 0);
});

test("Overlapping age bands rejected", () => {

  const invalid = structuredClone(config);

  invalid.bands[0].maximumAge = 6;

  assert.equal(
    calculateAgePricing(invalid, [30, 8]).valid,
    false
  );
});

test("Missing age bands rejected", () => {

  const invalid = structuredClone(config);

  invalid.bands[0].maximumAge = 4;

  assert.equal(
    calculateAgePricing(invalid, [30, 8]).valid,
    false
  );
});

test("Duplicate age band IDs rejected", () => {

  const invalid = structuredClone(config);

  invalid.bands[1].id = invalid.bands[0].id;

  assert.equal(
    calculateAgePricing(invalid, [30, 8]).valid,
    false
  );
});

for (const price of [-1, NaN, Infinity, 15.001]) {

  test(`Invalid age band price ${price}`, () => {

    const invalid = structuredClone(config);

    invalid.bands[1].unitPrice = price;

    assert.equal(
      calculateAgePricing(invalid, [30, 8]).valid,
      false
    );
  });
}

test("Unsupported currency rejected", () => {

  const invalid = {
    ...config,
    currency: "USD"
  };

  assert.equal(
    calculateAgePricing(invalid, [30, 8]).valid,
    false
  );
});

test("Admission age does not replace adult supervision", () => {

  const result = calculateAgePricing(config, [12, 17]);

  assert.equal(result.valid, false);
});

test("Invalid minimum participant configuration rejected", () => {

  const invalid = {
    ...config,
    minimumParticipants: 0
  };

  assert.equal(
    calculateAgePricing(invalid, [30, 8]).valid,
    false
  );
});

test("Age-dependent extras remain inactive", () => {

  assert.equal(catalogue.enabled, false);
  assert.equal(catalogue.experiences["11917"].enabled, false);
  assert.equal(item.enabled, false);
  assert.equal(item.confirmed, true);
  assert.equal(item.optional, true);
  assert.equal(item.duplicateSelectionAllowed, false);
  assert.equal(item.serverValidationRequired, true);
});

test("Sparse participant age arrays rejected", () => {
  const ages = [30, , 8];

  const result = calculateAgePricing(config, ages);

  assert.equal(result.valid, false);
  assert.equal(result.total, null);
  assert.deepEqual(result.lines, []);
});

test("Explicit undefined participant age rejected", () => {
  const result = calculateAgePricing(
    config,
    [30, undefined]
  );

  assert.equal(result.valid, false);
  assert.equal(result.total, null);
});
