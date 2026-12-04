import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  createCheckoutQuotation
} from "../src/lib/checkout-quotation.ts";

function load(filename) {
  return JSON.parse(
    readFileSync(
      new URL(
        `../src/data/${filename}`,
        import.meta.url
      ),
      "utf8"
    )
  );
}

const dependencies = {
  checkout: load("checkout-config.json"),
  policies: load("booking-policies.json"),
  tours: load("booking-config.json"),
  pickup: load("pickup-config.json"),
  extras: load("extras-config.json"),
  promotions: load("promotions-config.json")
};

const now = new Date(
  "2027-06-01T10:00:00Z"
);

const selection = {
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
  createdAt: "2027-06-01T10:00:00.000Z"
};

function quote(
  selected = selection,
  zone = "el-gouna",
  currency = "EUR"
) {
  return createCheckoutQuotation(
    dependencies,
    selected,
    zone,
    currency,
    now
  );
}

test("Complete shared Luxor quotation", () => {
  const result = quote();

  assert.equal(result.status, "priced");
  assert.equal(result.canReview, true);

  assert.equal(
    result.result.breakdown.tourSubtotal,
    258
  );

  assert.equal(
    result.result.breakdown.pickupSubtotal,
    12.5
  );

  assert.equal(
    result.result.breakdown.total,
    270.5
  );
});

test("Missing selection", () => {
  const result = quote(null);

  assert.equal(
    result.status,
    "missing-selection"
  );

  assert.equal(result.canReview, false);
  assert.equal(result.result, null);
});

test("Unknown experience", () => {
  const result = quote({
    ...selection,
    tourId: "999999"
  });

  assert.equal(
    result.status,
    "unknown-experience"
  );

  assert.equal(result.canReview, false);
});

for (const zone of [null, "", " "]) {
  test(`Missing pickup zone: ${zone}`, () => {
    const result = quote(selection, zone);

    assert.equal(
      result.status,
      "pending-pickup"
    );

    assert.equal(result.canReview, false);
    assert.equal(result.result, null);
  });
}

const pickupZones = [
  ["hurghada", 0],
  ["el-gouna", 12.5],
  ["sahl-hasheesh", 12.5],
  ["makadi-bay", 0],
  ["soma-bay", 12.5],
  ["safaga", 0]
];

for (const [zone, surcharge] of pickupZones) {

  test(`Shared Luxor pickup: ${zone}`, () => {

    const result = quote(selection, zone);

    assert.equal(result.status, "priced");

    assert.equal(
      result.result.breakdown.pickupSubtotal,
      surcharge
    );

    assert.equal(
      result.result.breakdown.total,
      258 + surcharge
    );
  });
}

for (const currency of ["EUR", "USD", "GBP"]) {

  test(`Quotation currency: ${currency}`, () => {

    const result = quote(
      selection,
      "el-gouna",
      currency
    );

    assert.equal(result.status, "priced");

    assert.equal(
      result.result.requestedCurrency,
      currency
    );

    assert.equal(
      result.result.breakdown.total,
      270.5
    );

    assert.ok(
      result.result.convertedTotal > 0
    );
  });
}

test("Unsupported currency rejected", () => {
  const result = quote(
    selection,
    "el-gouna",
    "EGP"
  );

  assert.equal(result.status, "invalid");
  assert.equal(result.canReview, false);
});

test("Unknown pickup zone requires inquiry", () => {
  const result = quote(
    selection,
    "unknown-zone"
  );

  assert.equal(result.status, "inquiry");
  assert.equal(result.canReview, true);
  assert.equal(result.result.breakdown, null);
});

test("Invalid shared departure weekday", () => {
  const result = quote({
    ...selection,
    date: "2027-06-08"
  });

  assert.equal(result.status, "invalid");
  assert.equal(result.canReview, false);
});

test("Invalid departure time", () => {
  const result = quote({
    ...selection,
    departure: "19:00"
  });

  assert.equal(result.status, "invalid");
  assert.equal(result.canReview, false);
});

test("Past departure rejected", () => {
  const result = quote({
    ...selection,
    date: "2027-05-01"
  });

  assert.equal(result.status, "invalid");
  assert.equal(result.canReview, false);
});

test("Excessive participant count rejected", () => {
  const result = quote({
    ...selection,
    participants: {
      adults: 100,
      children: 0,
      infants: 0
    }
  });

  assert.equal(result.status, "invalid");
  assert.equal(result.canReview, false);
});

test("Private Luxor quotation", () => {
  const result = quote({
    ...selection,
    mode: "private",
    participants: {
      adults: 2,
      children: 0,
      infants: 0
    }
  });

  assert.equal(result.status, "priced");

  assert.equal(
    result.result.breakdown.total,
    338
  );
});

test("Quotation ignores injected price", () => {
  const result = quote({
    ...selection,
    total: 1,
    confirmed: true
  });

  assert.equal(
    result.result.breakdown.total,
    270.5
  );
});

test("Quotation does not modify selection", () => {
  const original = structuredClone(selection);
  const copy = structuredClone(selection);

  quote(copy);

  assert.deepEqual(copy, original);
});

test("Quotation input uses independent participants", () => {
  const result = quote();

  assert.notEqual(
    result.input.participants,
    selection.participants
  );
});

test("Quotation cannot authorize booking or payment", () => {
  const result = quote();

  assert.equal(result.canSubmit, false);
  assert.equal(result.canReserve, false);
  assert.equal(result.canPay, false);

  assert.equal(
    result.result.inventoryConfirmed,
    false
  );

  assert.equal(
    result.result.priceGuaranteed,
    false
  );

  assert.equal(
    result.result.exchangeRateLocked,
    false
  );

  assert.equal(
    result.result.manualApprovalRequired,
    true
  );
});

// NATIVE PRIVATE ORANGE BAY QUOTATION

const nativeSelection = {
  ...selection,
  tourId: "vh-000001",
  mode: "private",
  departure: "08:00",
  participants: {
    adults: 2,
    children: 1,
    infants: 1
  }
};

const nativePickupZones = [
  ["hurghada", 0],
  ["el-gouna", 12.5],
  ["sahl-hasheesh", 12.5],
  ["makadi-bay", 12.5],
  ["soma-bay", 25],
  ["safaga", 37.5]
];

for (const [zone, surcharge] of nativePickupZones) {

  for (const currency of ["EUR", "USD", "GBP"]) {

    test(
      `Native Orange Bay quotation: ${zone} | ${currency}`,
      () => {

        const result = quote(
          nativeSelection,
          zone,
          currency
        );

        assert.equal(result.status, "priced");
        assert.equal(result.canReview, true);

        assert.equal(
          result.result.breakdown.tourSubtotal,
          150
        );

        assert.equal(
          result.result.breakdown.pickupSubtotal,
          surcharge
        );

        assert.equal(
          result.result.breakdown.total,
          150 + surcharge
        );

        assert.equal(
          result.result.requestedCurrency,
          currency
        );

        assert.ok(
          result.result.convertedTotal > 0
        );

        assert.equal(result.canSubmit, false);
        assert.equal(result.canReserve, false);
        assert.equal(result.canPay, false);
      }
    );
  }
}

test("Native quotation rejects unregistered experience", () => {
  const result = quote({
    ...nativeSelection,
    tourId: "vh-999999"
  });

  assert.equal(result.status, "unknown-experience");
  assert.equal(result.canReview, false);
});

test("Native quotation requires two adults", () => {
  const result = quote({
    ...nativeSelection,
    participants: {
      adults: 1,
      children: 1,
      infants: 0
    }
  });

  assert.equal(result.status, "invalid");
  assert.equal(result.canReview, false);
});

test("Native quotation enforces speedboat capacity", () => {
  const result = quote({
    ...nativeSelection,
    participants: {
      adults: 2,
      children: 4,
      infants: 1
    }
  });

  assert.equal(result.status, "invalid");
  assert.equal(result.canReview, false);
});

test("Native quotation ignores injected price", () => {
  const result = quote({
    ...nativeSelection,
    total: 1,
    confirmed: true
  }, "hurghada");

  assert.equal(result.status, "priced");
  assert.equal(result.result.breakdown.total, 150);
  assert.equal(result.canReserve, false);
  assert.equal(result.canPay, false);
});

test("Native quotation does not mutate selection", () => {
  const original = structuredClone(nativeSelection);
  const copy = structuredClone(nativeSelection);

  quote(copy);

  assert.deepEqual(copy, original);
});
