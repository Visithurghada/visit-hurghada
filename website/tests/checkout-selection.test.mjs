import test from "node:test";
import assert from "node:assert/strict";

import {
  parseCheckoutSelection
} from "../src/lib/checkout-selection.ts";

const base = {
  version: 1,
  tourId: "3072",
  mode: "shared",
  date: "2027-06-07",
  departure: "05:00",
  participants: {
    adults: 2,
    children: 1,
    infants: 0
  },
  currency: "EUR",
  createdAt: "2026-12-01T12:00:00.000Z"
};

function parse(overrides = {}) {
  return parseCheckoutSelection(
    JSON.stringify({
      ...structuredClone(base),
      ...overrides
    })
  );
}

test("Valid checkout selection", () => {
  assert.deepEqual(parse(), base);
});

for (const mode of ["private", "shared"]) {
  for (const currency of ["EUR", "USD", "GBP"]) {
    test(`${mode} | ${currency}`, () => {
      assert.ok(parse({ mode, currency }));
    });
  }
}

for (const departure of [
  "05:00",
  "15:00",
  "morning",
  "afternoon",
  null
]) {
  test(`Valid departure: ${departure}`, () => {
    assert.ok(parse({ departure }));
  });
}

const invalid = [
  ["version", 2],
  ["version", "1"],
  ["tourId", ""],
  ["tourId", 3072],
  ["tourId", "__proto__"],
  ["tourId", "constructor"],
  ["mode", "unknown"],
  ["date", ""],
  ["date", "2027-02-30"],
  ["date", "2027-13-01"],
  ["date", "07/06/2027"],
  ["departure", ""],
  ["departure", 500],
  ["departure", "<script>"],
  ["currency", "EGP"],
  ["currency", "unknown"],
  ["createdAt", "invalid"],
  ["createdAt", null],
  ["participants", null],
  ["participants", {}]
];

for (const [field, value] of invalid) {
  test(`Reject invalid ${field}: ${JSON.stringify(value)}`, () => {
    assert.equal(parse({ [field]: value }), null);
  });
}

for (const category of [
  "adults",
  "children",
  "infants"
]) {
  for (const count of [-1, 1.5, "2", null]) {
    test(`Reject ${category}: ${count}`, () => {
      assert.equal(
        parse({
          participants: {
            ...base.participants,
            [category]: count
          }
        }),
        null
      );
    });
  }
}

test("At least one adult required", () => {
  assert.equal(
    parse({
      participants: {
        adults: 0,
        children: 2,
        infants: 0
      }
    }),
    null
  );
});

test("Reject unsafe participant total", () => {
  assert.equal(
    parse({
      participants: {
        adults: Number.MAX_SAFE_INTEGER,
        children: 1,
        infants: 0
      }
    }),
    null
  );
});

for (const raw of [
  null,
  "",
  "invalid JSON",
  "null",
  "[]",
  "{}"
]) {
  test(`Reject malformed storage: ${raw}`, () => {
    assert.equal(
      parseCheckoutSelection(raw),
      null
    );
  });
}

test("Untrusted price fields discarded", () => {
  const result = parse({
    total: 1,
    convertedTotal: 1,
    bookingConfirmed: true
  });

  assert.deepEqual(result, base);
});

test("Personal information is not retained", () => {
  const result = parse({
    customer: {
      email: "example@example.com"
    }
  });

  assert.deepEqual(result, base);
});

test("Native experience checkout selection", () => {
  const result = parse({
    tourId: "vh-000001",
    mode: "private",
    departure: "08:00"
  });

  assert.ok(result);
  assert.equal(result.tourId, "vh-000001");
  assert.equal(result.mode, "private");
  assert.equal(result.departure, "08:00");
});

for (const tourId of [
  "vh-000000",
  "vh-1",
  "VH-000001",
  "vh-abcdef",
  "vh-000001/extra",
  "../vh-000001",
  "vh-000001 "
]) {
  test(`Reject malformed native checkout ID: ${tourId}`, () => {
    assert.equal(parse({ tourId }), null);
  });
}

test("Native checkout selection discards untrusted pricing", () => {
  const result = parse({
    tourId: "vh-000001",
    mode: "private",
    total: 1,
    bookingConfirmed: true
  });

  assert.ok(result);
  assert.equal(result.tourId, "vh-000001");
  assert.equal(Object.hasOwn(result, "total"), false);
  assert.equal(
    Object.hasOwn(result, "bookingConfirmed"),
    false
  );
});
