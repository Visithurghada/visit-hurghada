import test from "node:test";
import assert from "node:assert/strict";

import {
  createCurrencyPreference,
  readCurrencyPreference
} from "../src/lib/currency-preferences.ts";

const supported = ["EUR", "USD", "GBP"];

const now = new Date(
  "2026-12-01T12:00:00.000Z"
);

const expiry =
  "2027-12-01T12:00:00.000Z";

for (const currency of supported) {

  test(`Create and restore ${currency}`, () => {

    const record = createCurrencyPreference(
      currency, supported, expiry, now
    );

    assert.equal(record.currency, currency);

    assert.deepEqual(
      readCurrencyPreference(
        JSON.stringify(record),
        supported,
        true,
        expiry,
        now
      ),
      record
    );
  });

  test(`Block ${currency} without consent`, () => {

    const record = createCurrencyPreference(
      currency, supported, expiry, now
    );

    assert.equal(
      readCurrencyPreference(
        JSON.stringify(record),
        supported,
        false,
        expiry,
        now
      ),
      null
    );
  });
}

test("Unsupported currency rejected", () => {

  assert.throws(() =>
    createCurrencyPreference(
      "INVALID", supported, expiry, now
    )
  );
});

test("Legacy currency storage rejected", () => {

  assert.equal(
    readCurrencyPreference(
      "USD", supported, true, expiry, now
    ),
    null
  );
});

test("Expired currency preference rejected", () => {

  const record = createCurrencyPreference(
    "USD", supported, expiry, now
  );

  assert.equal(
    readCurrencyPreference(
      JSON.stringify(record),
      supported,
      true,
      expiry,
      new Date(expiry)
    ),
    null
  );
});

test("Currency expiry limited by consent expiry", () => {

  const earlierExpiry =
    "2027-01-01T12:00:00.000Z";

  const record = createCurrencyPreference(
    "USD", supported, earlierExpiry, now
  );

  assert.equal(record.expiresAt, earlierExpiry);
});

test("Currency storage cannot exceed twelve months", () => {

  const record = createCurrencyPreference(
    "GBP",
    supported,
    "2030-12-01T12:00:00.000Z",
    now
  );

  assert.equal(record.expiresAt, expiry);
});

test("Leap year expiry correctly clamped", () => {

  const record = createCurrencyPreference(
    "EUR",
    supported,
    "2030-01-01T00:00:00.000Z",
    new Date("2028-02-29T12:00:00.000Z")
  );

  assert.equal(
    record.expiresAt,
    "2029-02-28T12:00:00.000Z"
  );
});

for (const raw of [
  null,
  "",
  "{}",
  "[]",
  "{invalid-json}",
  '"USD"'
]) {

  test(`Invalid stored record: ${raw}`, () => {

    assert.equal(
      readCurrencyPreference(
        raw, supported, true, expiry, now
      ),
      null
    );
  });
}

test("Missing consent expiry blocks storage", () => {

  const record = createCurrencyPreference(
    "EUR", supported, expiry, now
  );

  assert.equal(
    readCurrencyPreference(
      JSON.stringify(record),
      supported,
      true,
      null,
      now
    ),
    null
  );
});

test("Manipulated expiration rejected", () => {

  const record = createCurrencyPreference(
    "USD", supported, expiry, now
  );

  record.expiresAt =
    "2035-12-01T12:00:00.000Z";

  assert.equal(
    readCurrencyPreference(
      JSON.stringify(record),
      supported,
      true,
      expiry,
      now
    ),
    null
  );
});
