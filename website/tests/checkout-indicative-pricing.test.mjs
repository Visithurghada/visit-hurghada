import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  createCheckoutQuotation
} from "../src/lib/checkout-quotation.ts";

import {
  getIndicativePricing
} from "../src/lib/checkout-indicative-pricing.ts";

import {
  getExchangeRate
} from "../src/lib/currency.ts";

function load(name) {
  return JSON.parse(
    readFileSync(`src/data/${name}.json`, "utf8")
  );
}

const dependencies = {
  checkout: load("checkout-config"),
  policies: load("booking-policies"),
  tours: load("booking-config"),
  pickup: load("pickup-config"),
  extras: load("extras-config"),
  promotions: load("promotions-config"),
  participantAges: load("participant-age-config"),
  ageExtras: load("age-pricing-config")
};

const now = new Date("2027-01-01T10:00:00Z");

function quote(
  ages = [30, 8],
  tickets = true,
  zone = "hurghada",
  currency = "EUR",
  preview = true
) {

  const selection = {
    version: 1,
    tourId: "11917",
    mode: "private",
    date: "2027-02-01",
    departure: null,
    participants: {
      adults: ages.filter(age => age >= 18).length,
      children: ages.filter(
        age => age >= 1 && age < 18
      ).length,
      infants: ages.filter(age => age < 1).length
    },
    currency,
    createdAt: now.toISOString()
  };

  return createCheckoutQuotation(
    dependencies,
    selection,
    zone,
    currency,
    now,
    {
      participantAges: ages,
      ageExtras: tickets
        ? [{ id: "mini-egypt-park-admission" }]
        : []
    },
    {
      previewAgePricing: preview
    }
  );
}

const cases = [
  [[30,35], false, 20, 0, 20],
  [[30,35], true, 20, 60, 80],
  [[30,3], true, 20, 30, 50],
  [[30,5], true, 20, 30, 50],
  [[30,6], true, 20, 45, 65],
  [[30,8], true, 20, 45, 65],
  [[30,11], true, 20, 45, 65],
  [[30,12], true, 20, 60, 80],
  [[30,17], true, 20, 60, 80],
  [[30,35,4,8], true, 40, 75, 115],
  [[30,35,6,11], true, 40, 90, 130],
  [Array(16).fill(30), true, 160, 480, 640]
];

for (
  const [
    ages,
    tickets,
    transport,
    admission,
    total
  ] of cases
) {

  test(
    `Indicative pricing ${ages.join(",")} = EUR ${total}`,
    () => {

      const quotation = quote(ages, tickets);

      assert.equal(quotation.status, "inquiry");

      const estimate =
        getIndicativePricing(quotation);

      assert.ok(estimate);

      assert.equal(estimate.transport, transport);
      assert.equal(estimate.admission, admission);
      assert.equal(estimate.pickup, 0);
      assert.equal(estimate.total, total);
      assert.equal(estimate.admissionSelected, tickets);

      assert.equal(estimate.indicative, true);
      assert.equal(estimate.priceGuaranteed, false);
      assert.equal(estimate.canReserve, false);
      assert.equal(estimate.canPay, false);

      assert.equal(quotation.result.breakdown, null);
      assert.equal(quotation.result.convertedTotal, null);
      assert.equal(quotation.canSubmit, false);
    }
  );
}

const zones = {
  hurghada: 0,
  "el-gouna": 5,
  "sahl-hasheesh": 5,
  "makadi-bay": 5,
  "soma-bay": 10,
  safaga: 15
};

for (const [zone, rate] of Object.entries(zones)) {

  test(`Pickup surcharge | ${zone}`, () => {

    const estimate = getIndicativePricing(
      quote([30,35,4,8], true, zone)
    );

    assert.ok(estimate);
    assert.equal(estimate.transport, 40);
    assert.equal(estimate.admission, 75);
    assert.equal(estimate.pickup, rate * 3);
    assert.equal(estimate.total, 115 + rate * 3);
  });
}

for (const currency of ["EUR", "USD", "GBP"]) {

  test(`Indicative currency conversion | ${currency}`, () => {

    const estimate = getIndicativePricing(
      quote([30,8], true, "hurghada", currency)
    );

    assert.ok(estimate);

    const rate = getExchangeRate(currency);

    assert.ok(rate > 0);

    assert.equal(estimate.total, 65);
    assert.equal(estimate.convertedCurrency, currency);

    assert.equal(
      estimate.convertedTotal,
      Math.round(65 * rate * 100) / 100
    );
  });
}

test("Free admission retains ticket quantity", () => {

  const estimate = getIndicativePricing(
    quote([30,3], true)
  );

  assert.ok(estimate);

  const free = estimate.admissionLines.find(
    line => line.unitPrice === 0
  );

  assert.ok(free);
  assert.equal(free.quantity, 1);
  assert.equal(free.subtotal, 0);
});

test("Transportation only has no admission lines", () => {

  const estimate = getIndicativePricing(
    quote([30,8], false)
  );

  assert.ok(estimate);
  assert.equal(estimate.admissionSelected, false);
  assert.deepEqual(estimate.admissionLines, []);
  assert.equal(estimate.total, 20);
});

test("Production quotation cannot expose estimate", () => {

  const quotation = quote(
    [30,8],
    true,
    "hurghada",
    "EUR",
    false
  );

  assert.equal(getIndicativePricing(quotation), null);
});

test("Missing pickup selection cannot expose estimate", () => {

  assert.equal(
    getIndicativePricing(
      quote([30,8], true, null)
    ),
    null
  );
});

test("Invalid participant ages cannot expose estimate", () => {

  assert.equal(
    getIndicativePricing(
      quote([30,0], true)
    ),
    null
  );
});

test("Unrelated experiences cannot use this estimate", () => {

  const quotation = quote();

  quotation.selection.tourId = "3072";

  assert.equal(getIndicativePricing(quotation), null);
});

test("Invalid quotation cannot expose estimate", () => {

  const quotation = quote();

  quotation.status = "invalid";

  assert.equal(getIndicativePricing(quotation), null);
});

test("Missing age pricing result cannot expose estimate", () => {

  const quotation = quote();

  quotation.result.ageExtras = null;

  assert.equal(getIndicativePricing(quotation), null);
});

test("Unconfirmed pickup cannot expose estimate", () => {

  const quotation = quote();

  quotation.result.pickup.valid = false;

  assert.equal(getIndicativePricing(quotation), null);
});

test("Unknown component price cannot expose estimate", () => {

  const quotation = quote();

  quotation.result.ageExtras.total = null;

  assert.equal(getIndicativePricing(quotation), null);
});

test("Negative component price cannot expose estimate", () => {

  const quotation = quote();

  quotation.result.ageExtras.total = -10;

  assert.equal(getIndicativePricing(quotation), null);
});

test("Non-finite component price cannot expose estimate", () => {

  const quotation = quote();

  quotation.result.ageExtras.total = Infinity;

  assert.equal(getIndicativePricing(quotation), null);
});

test("Discount cannot exceed transportation subtotal", () => {

  const quotation = quote();

  quotation.result.discount.discount = 100;

  assert.equal(getIndicativePricing(quotation), null);
});

test("Unexpected component currency rejected", () => {

  const quotation = quote();

  quotation.result.ageExtras.currency = "USD";

  assert.equal(getIndicativePricing(quotation), null);
});

test("Estimate does not mutate original quotation", () => {

  const quotation = quote();

  const original = structuredClone(quotation);

  getIndicativePricing(quotation);

  assert.deepEqual(quotation, original);
});

test("Production activation remains disabled", () => {

  assert.equal(
    dependencies.checkout.checkoutEnabled,
    false
  );

  assert.equal(
    dependencies.participantAges.enabled,
    false
  );

  assert.equal(
    dependencies.ageExtras.enabled,
    false
  );
});
