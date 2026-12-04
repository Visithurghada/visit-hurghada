import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  calculateCheckout
} from "../src/lib/booking-checkout.ts";

import {
  convertPrice
} from "../src/lib/currency.ts";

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
  promotions: load("promotions-config.json"),
  participantAges: load("participant-age-config.json"),
  ageExtras: load("age-pricing-config.json")
};

const now = new Date(
  "2027-06-01T10:00:00Z"
);

const base = {
  tourId: "3072",
  mode: "shared",
  date: "2027-06-07",
  departure: "05:00",

  participants: {
    adults: 2,
    children: 1,
    infants: 0
  },

  pickupZoneId: "el-gouna",
  extras: [],
  promotionalCode: null,
  currency: "EUR"
};

function quote(
  overrides = {},
  config = dependencies,
  options = {}
) {
  return calculateCheckout(
    config,
    {
      ...base,
      ...overrides
    },
    now,
    options
  );
}

test("Luxor shared complete EUR quotation", () => {
  const result = quote();

  assert.equal(result.status, "priced");
  assert.equal(result.valid, true);

  assert.deepEqual(result.breakdown, {
    tourSubtotal: 258,
    pickupSubtotal: 12.50,
    extrasSubtotal: 0,
    discount: 0,
    taxAdded: 0,
    total: 270.50
  });

  assert.equal(result.convertedTotal, 270.50);
  assert.equal(result.exchangeRate, 1);
});

for (const currency of [
  "EUR",
  "USD",
  "GBP"
]) {

  test(`Luxor quotation in ${currency}`, () => {

    const result = quote({ currency });

    const expected = convertPrice(
      270.50,
      currency
    );

    assert.equal(result.status, "priced");

    assert.equal(
      result.convertedTotal,
      expected.amount
    );

    assert.equal(
      result.exchangeRate,
      expected.exchangeRate
    );

    assert.equal(
      result.breakdown.total,
      270.50
    );
  });
}

const sharedZones = {
  "hurghada": 0,
  "el-gouna": 12.50,
  "sahl-hasheesh": 12.50,
  "makadi-bay": 0,
  "soma-bay": 12.50,
  "safaga": 0
};

for (
  const [zone, surcharge]
  of Object.entries(sharedZones)
) {

  test(`Luxor shared pickup: ${zone}`, () => {

    const result = quote({
      pickupZoneId: zone
    });

    assert.equal(result.status, "priced");

    assert.equal(
      result.breakdown.pickupSubtotal,
      surcharge
    );

    assert.equal(
      result.breakdown.total,
      258 + surcharge
    );
  });

  test(`Luxor private pickup: ${zone}`, () => {

    const result = quote({
      mode: "private",
      pickupZoneId: zone,
      participants: {
        adults: 2,
        children: 0,
        infants: 0
      }
    });

    assert.equal(result.status, "priced");

    assert.equal(
      result.breakdown.pickupSubtotal,
      0
    );

    assert.equal(
      result.breakdown.total,
      338
    );
  });
}

test("Missing mandatory pickup rejected", () => {
  assert.equal(
    quote({
      pickupZoneId: null
    }).status,
    "invalid"
  );
});

test("Unknown pickup zone requires inquiry", () => {
  const result = quote({
    pickupZoneId: "unknown"
  });

  assert.equal(result.status, "inquiry");
  assert.equal(result.breakdown, null);
  assert.equal(result.convertedTotal, null);
});

test("Unsupported currency rejected", () => {
  assert.equal(
    quote({
      currency: "JPY"
    }).status,
    "invalid"
  );
});

test("Unknown experience rejected", () => {
  assert.equal(
    quote({
      tourId: "unknown"
    }).status,
    "invalid"
  );
});

test("Inherited object key rejected", () => {
  assert.equal(
    quote({
      tourId: "__proto__"
    }).status,
    "invalid"
  );
});

test("Invalid mode rejected", () => {
  assert.equal(
    quote({
      mode: "unknown"
    }).status,
    "invalid"
  );
});

test("Closed operating day rejected", () => {
  assert.equal(
    quote({
      date: "2027-06-08"
    }).status,
    "invalid"
  );
});

test("Invalid departure rejected", () => {
  assert.equal(
    quote({
      departure: "12:00"
    }).status,
    "invalid"
  );
});

test("Missing departure rejected", () => {
  assert.equal(
    quote({
      departure: undefined
    }).status,
    "invalid"
  );
});

test("Past date rejected", () => {
  assert.equal(
    quote({
      date: "2027-05-01"
    }).status,
    "invalid"
  );
});

test("Date beyond booking horizon rejected", () => {
  assert.equal(
    quote({
      date: "2029-06-07"
    }).status,
    "invalid"
  );
});

test("Capacity exceeded rejected", () => {
  assert.equal(
    quote({
      participants: {
        adults: 9,
        children: 0,
        infants: 0
      }
    }).status,
    "invalid"
  );
});

test("No adults rejected", () => {
  assert.equal(
    quote({
      participants: {
        adults: 0,
        children: 2,
        infants: 0
      }
    }).status,
    "invalid"
  );
});

test("Negative participant count rejected", () => {
  assert.equal(
    quote({
      participants: {
        adults: 2,
        children: -1,
        infants: 0
      }
    }).status,
    "invalid"
  );
});

test("Inactive production promotion rejected", () => {
  assert.equal(
    quote({
      promotionalCode: "TEST10"
    }).status,
    "invalid"
  );
});

test("Inactive production extras rejected", () => {
  assert.equal(
    quote({
      extras: [{
        id: "unknown-extra"
      }]
    }).status,
    "invalid"
  );
});

test("Inquiry-only experience has no final price", () => {

  const result = quote({
    tourId: "11911"
  });

  assert.equal(result.status, "inquiry");
  assert.equal(result.breakdown, null);
  assert.equal(result.convertedTotal, null);
});

test("Unconfirmed departure requires inquiry", () => {

  const result = quote({
    tourId: "11882",
    mode: "shared",
    departure: undefined,
    participants: {
      adults: 2,
      children: 0,
      infants: 0
    }
  });

  assert.equal(result.status, "inquiry");
  assert.equal(result.breakdown, null);
});

test("Same-day future departure requires inquiry", () => {

  const result = quote({
    tourId: "11464",
    mode: "private",
    date: "2027-06-01",
    departure: "17:00",
    participants: {
      adults: 2,
      children: 0,
      infants: 0
    }
  });

  assert.equal(result.status, "inquiry");
  assert.equal(result.convertedTotal, null);
});

test("Quotation cannot reserve or collect payment", () => {

  const result = quote();

  assert.equal(result.status, "priced");
  assert.equal(result.canReserve, false);
  assert.equal(result.canPay, false);
  assert.equal(result.inventoryConfirmed, false);
  assert.equal(result.priceGuaranteed, false);
  assert.equal(result.exchangeRateLocked, false);
  assert.equal(result.manualApprovalRequired, true);
  assert.equal(result.checkoutEnabled, false);
});

test("Synthetic extras and promotion combined", () => {

  const config = structuredClone(dependencies);

  config.checkout.discounts.enabled = true;

  config.promotions = {
    enabled: true,
    currency: "EUR",
    codes: [{
      code: "TEST10",
      enabled: true,
      confirmed: true,
      type: "percentage",
      value: 10
    }]
  };

  config.extras["3072"] = {
    enabled: true,
    currency: "EUR",
    items: [{
      id: "test-photo",
      name: "Test photography",
      enabled: true,
      confirmed: true,
      pricingModel: "per-booking",
      unitPrice: 25
    }]
  };

  const result = quote(
    {
      extras: [{
        id: "test-photo"
      }],
      promotionalCode: "TEST10"
    },
    config
  );

  assert.equal(result.status, "priced");

  assert.deepEqual(result.breakdown, {
    tourSubtotal: 258,
    pickupSubtotal: 12.50,
    extrasSubtotal: 25,
    discount: 25.80,
    taxAdded: 0,
    total: 269.70
  });
});

test("Global discount switch overrides catalogue", () => {

  const config = structuredClone(dependencies);

  config.promotions = {
    enabled: true,
    currency: "EUR",
    codes: [{
      code: "TEST10",
      enabled: true,
      confirmed: true,
      type: "percentage",
      value: 10
    }]
  };

  assert.equal(
    quote(
      {
        promotionalCode: "TEST10"
      },
      config
    ).status,
    "invalid"
  );
});

test("Production configuration remains unchanged", () => {

  assert.equal(
    dependencies.checkout.checkoutEnabled,
    false
  );

  assert.equal(
    dependencies.promotions.enabled,
    false
  );

  assert.deepEqual(
    dependencies.promotions.codes,
    []
  );

  assert.ok(
    Object.values(dependencies.extras).every(
      tour =>
        !tour.enabled &&
        tour.items.length === 0
    )
  );
});

const productionCases = [
  {
    id: "vh-000001",
    mode: "private",
    departure: "08:00",
    subtotal: 120
  },
  {
    id: "3072",
    mode: "private",
    departure: "05:00",
    subtotal: 338
  },
  {
    id: "3072",
    mode: "shared",
    departure: "05:00",
    subtotal: 198
  },
  {
    id: "11464",
    mode: "private",
    departure: "10:00",
    subtotal: 80
  },
  {
    id: "11535",
    mode: "private",
    departure: "10:00",
    subtotal: 80
  },
  {
    id: "11636",
    mode: "private",
    departure: "01:00",
    subtotal: 318
  },
  {
    id: "11683",
    mode: "private",
    date: "2027-06-08",
    departure: "05:00",
    subtotal: 158
  },
  {
    id: "11714",
    mode: "shared",
    departure: "08:00",
    subtotal: 60
  },
  {
    id: "11728",
    mode: "shared",
    departure: "08:00",
    subtotal: 98
  },
  {
    id: "11809",
    mode: "shared",
    departure: "09:00",
    subtotal: 98
  },
  {
    id: "11821",
    mode: "shared",
    departure: "12:00",
    subtotal: 58
  }
];

const standardPickupRates = {
  "hurghada": 0,
  "el-gouna": 5,
  "sahl-hasheesh": 5,
  "makadi-bay": 5,
  "soma-bay": 10,
  "safaga": 15
};

for (const experience of productionCases) {

  for (
    const [zone, rate]
    of Object.entries(standardPickupRates)
  ) {

    for (const currency of [
      "EUR", "USD", "GBP"
    ]) {

      test(
        `Production ${experience.id} | ${experience.mode} | ${zone} | ${currency}`,
        () => {

          const result = quote({
            tourId: experience.id,
            mode: experience.mode,
            date:
              experience.date ??
              "2027-06-07",
            departure:
              experience.departure,
            participants: {
              adults: 2,
              children: 0,
              infants: 0
            },
            pickupZoneId: zone,
            currency
          });

          let expectedPickup = rate * 2;

          if (experience.id === "3072") {

            if (experience.mode === "private") {

              expectedPickup = 0;

            } else {

              expectedPickup = [
                "el-gouna",
                "sahl-hasheesh",
                "soma-bay"
              ].includes(zone)
                ? 10
                : 0;
            }
          }

          const expectedTotal =
            experience.subtotal +
            expectedPickup;

          const converted = convertPrice(
            expectedTotal,
            currency
          );

          assert.equal(
            result.status,
            "priced",
            result.reason
          );

          assert.equal(
            result.breakdown.tourSubtotal,
            experience.subtotal
          );

          assert.equal(
            result.breakdown.pickupSubtotal,
            expectedPickup
          );

          assert.equal(
            result.breakdown.extrasSubtotal,
            0
          );

          assert.equal(
            result.breakdown.discount,
            0
          );

          assert.equal(
            result.breakdown.taxAdded,
            0
          );

          assert.equal(
            result.breakdown.total,
            expectedTotal
          );

          assert.equal(
            result.convertedTotal,
            converted.amount
          );

          assert.equal(
            result.exchangeRate,
            converted.exchangeRate
          );

          assert.equal(
            result.priceGuaranteed,
            false
          );

          assert.equal(
            result.canReserve,
            false
          );

          assert.equal(
            result.canPay,
            false
          );
        }
      );
    }
  }
}

const inquiryCases = [
  {
    id: "11851",
    mode: "shared",
    departure: undefined
  },
  {
    id: "11857",
    mode: "shared",
    departure: undefined
  },
  {
    id: "11882",
    mode: "shared",
    departure: undefined
  },
  {
    id: "11911",
    mode: "private",
    departure: undefined
  },
  {
    id: "11917",
    mode: "private",
    departure: undefined
  }
];

for (const experience of inquiryCases) {

  for (const zone of Object.keys(
    standardPickupRates
  )) {

    for (const currency of [
      "EUR", "USD", "GBP"
    ]) {

      test(
        `Inquiry ${experience.id} | ${zone} | ${currency}`,
        () => {

          const result = quote({
            tourId: experience.id,
            mode: experience.mode,
            departure:
              experience.departure,
            participants: {
              adults: 2,
              children: 0,
              infants: 0
            },
            pickupZoneId: zone,
            currency,

            ...(experience.id === "11917"
              ? {
                  participantAges: [30, 35],
                  ageExtras: []
                }
              : {})

          }, dependencies, {
            previewAgePricing:
              experience.id === "11917"
          });

          if (experience.id === "11917") {
            assert.equal(result.pricing.total, 20);
            assert.equal(result.ageExtras.total, 0);
          }

          assert.equal(
            result.status,
            "inquiry",
            result.reason
          );

          assert.equal(
            result.breakdown,
            null
          );

          assert.equal(
            result.convertedTotal,
            null
          );

          assert.equal(
            result.priceGuaranteed,
            false
          );

          assert.equal(
            result.canReserve,
            false
          );

          assert.equal(
            result.canPay,
            false
          );
        }
      );
    }
  }
}

test("All 16 production experiences covered", () => {

  const covered = new Set([
    ...productionCases.map(
      item => item.id
    ),
    ...inquiryCases.map(
      item => item.id
    ),
    "12718"
  ]);

  assert.equal(covered.size, 16);

  assert.deepEqual(
    [...covered].sort(),
    Object.keys(
      dependencies.tours
    ).sort()
  );
});

test("Infants receive confirmed free Luxor pricing", () => {

  const result = quote({
    participants: {
      adults: 2,
      children: 1,
      infants: 1
    }
  });

  assert.equal(result.status, "priced");
  assert.equal(result.breakdown.total, 270.50);
});

test("Private dolphin trip requires two adults", () => {

  const result = quote({
    tourId: "12718",
    mode: "private",
    departure: "08:00",
    participants: {
      adults: 1,
      children: 0,
      infants: 0
    }
  });

  assert.equal(result.status, "invalid");
});

test("Unsupported infant participation rejected", () => {

  const result = quote({
    tourId: "11809",
    mode: "shared",
    departure: "09:00",
    participants: {
      adults: 2,
      children: 0,
      infants: 1
    }
  });

  assert.equal(result.status, "invalid");
});

test("Mandatory pickup cannot be bypassed", () => {

  const config = structuredClone(
    dependencies
  );

  config.pickup["3072"].model =
    "not-offered";

  delete config.pickup["3072"]
    .modeOverrides;

  const result = quote({}, config);

  assert.equal(result.status, "inquiry");
  assert.equal(result.breakdown, null);
});

test("Missing pickup configuration requires inquiry", () => {

  const config = structuredClone(
    dependencies
  );

  delete config.pickup["3072"];

  const result = quote({}, config);

  assert.equal(result.status, "inquiry");
  assert.equal(result.breakdown, null);
});

test("Tax policy conflict prevents quotation", () => {

  const config = structuredClone(
    dependencies
  );

  config.checkout.taxes.addTaxAtCheckout =
    true;

  const result = quote({}, config);

  assert.equal(result.status, "inquiry");
  assert.equal(result.breakdown, null);
});

test("Global extras switch enforced", () => {

  const config = structuredClone(
    dependencies
  );

  config.checkout.extras.supported =
    false;

  const result = quote(
    {
      extras: [{
        id: "test-extra"
      }]
    },
    config
  );

  assert.equal(result.status, "invalid");
});

test("Unconfirmed extra prevents final quotation", () => {

  const config = structuredClone(
    dependencies
  );

  config.extras["3072"] = {
    enabled: true,
    currency: "EUR",
    items: [{
      id: "test-extra",
      name: "Test service",
      enabled: true,
      confirmed: false,
      pricingModel: "per-booking",
      unitPrice: 25
    }]
  };

  const result = quote(
    {
      extras: [{
        id: "test-extra"
      }]
    },
    config
  );

  assert.equal(result.status, "inquiry");
  assert.equal(result.breakdown, null);
});

test("Full tour discount preserves pickup charge", () => {

  const config = structuredClone(
    dependencies
  );

  config.checkout.discounts.enabled =
    true;

  config.promotions = {
    enabled: true,
    currency: "EUR",
    codes: [{
      code: "TEST100",
      enabled: true,
      confirmed: true,
      type: "percentage",
      value: 100
    }]
  };

  const result = quote(
    {
      promotionalCode: "TEST100"
    },
    config
  );

  assert.equal(result.status, "priced");
  assert.equal(result.breakdown.discount, 258);
  assert.equal(result.breakdown.total, 12.50);
});

test("Live configuration cannot execute reservations", () => {

  const config = structuredClone(
    dependencies
  );

  config.checkout.checkoutEnabled =
    true;

  config.policies.liveReservationsEnabled =
    true;

  config.tours["3072"].bookingEnabled =
    true;

  const result = quote({}, config);

  assert.equal(result.status, "priced");
  assert.equal(result.canReserve, false);
  assert.equal(result.canPay, false);
  assert.equal(result.inventoryConfirmed, false);
  assert.equal(result.priceGuaranteed, false);
});

// NATIVE PRIVATE ORANGE BAY CHECKOUT

const nativeOrangeBay = {
  tourId: "vh-000001",
  mode: "private",
  date: "2027-06-07",
  departure: "08:00"
};

for (let adults = 2; adults <= 6; adults++) {
  for (let children = 0; children <= 4; children++) {
    for (let infants = 0; infants <= 4; infants++) {

      if (adults + children + infants > 6) {
        continue;
      }

      for (const [zone, rate] of Object.entries(
        standardPickupRates
      )) {

        for (const currency of ["EUR", "USD", "GBP"]) {

          test(
            `Native Orange Bay | A:${adults} C:${children} I:${infants} | ${zone} | ${currency}`,
            () => {

              const result = quote({
                ...nativeOrangeBay,
                participants: {
                  adults,
                  children,
                  infants
                },
                pickupZoneId: zone,
                currency
              });

              const tourSubtotal =
                adults * 60 + children * 30;

              const pickupSubtotal =
                adults * rate + children * rate / 2;

              const total =
                tourSubtotal + pickupSubtotal;

              const converted =
                convertPrice(total, currency);

              assert.equal(result.valid, true);
              assert.equal(result.status, "priced");

              assert.deepEqual(result.breakdown, {
                tourSubtotal,
                pickupSubtotal,
                extrasSubtotal: 0,
                discount: 0,
                taxAdded: 0,
                total
              });

              assert.equal(
                result.convertedTotal,
                converted.amount
              );

              assert.equal(
                result.exchangeRate,
                converted.exchangeRate
              );

              assert.equal(
                result.inventoryConfirmed,
                false
              );

              assert.equal(
                result.priceGuaranteed,
                false
              );

              assert.equal(
                result.exchangeRateLocked,
                false
              );

              assert.equal(
                result.manualApprovalRequired,
                true
              );

              assert.equal(result.canReserve, false);
              assert.equal(result.canPay, false);
            }
          );
        }
      }
    }
  }
}

const nativeInvalidCases = [
  {
    name: "One adult and one child",
    participants: {
      adults: 1,
      children: 1,
      infants: 0
    }
  },
  {
    name: "No adults",
    participants: {
      adults: 0,
      children: 2,
      infants: 0
    }
  },
  {
    name: "Capacity exceeded by infant",
    participants: {
      adults: 6,
      children: 0,
      infants: 1
    }
  },
  {
    name: "Seven participants",
    participants: {
      adults: 2,
      children: 3,
      infants: 2
    }
  }
];

for (const item of nativeInvalidCases) {

  test(`Native Orange Bay rejects: ${item.name}`, () => {

    const result = quote({
      ...nativeOrangeBay,
      participants: item.participants
    });

    assert.equal(result.valid, false);
    assert.equal(result.canReserve, false);
    assert.equal(result.canPay, false);
  });
}

test("Native Orange Bay rejects shared booking", () => {
  const result = quote({
    ...nativeOrangeBay,
    mode: "shared"
  });

  assert.equal(result.valid, false);
  assert.equal(result.canReserve, false);
});

test("Native Orange Bay rejects invalid departure", () => {
  const result = quote({
    ...nativeOrangeBay,
    departure: "10:00"
  });

  assert.equal(result.valid, false);
  assert.equal(result.canReserve, false);
});

test("Native Orange Bay unknown pickup requires inquiry", () => {
  const result = quote({
    ...nativeOrangeBay,
    pickupZoneId: "unknown-zone"
  });

  assert.equal(result.status, "inquiry");
  assert.equal(result.breakdown, null);
  assert.equal(result.canReserve, false);
  assert.equal(result.canPay, false);
});

test("Native Orange Bay commercial inventory synchronized", () => {
  const expected = Object.keys(
    dependencies.tours
  ).sort();

  assert.deepEqual(
    Object.keys(dependencies.pickup).sort(),
    expected
  );

  assert.deepEqual(
    Object.keys(dependencies.extras).sort(),
    expected
  );

  assert.equal(
    dependencies.tours["vh-000001"].bookingEnabled,
    false
  );
});


 // Seasonal Quad Safari checkout safeguards

for (const [id, referenceTime] of [
  ["11851", "05:00"],
  ["11857", "15:00"]
]) {

  const selection = {
    tourId: id,
    mode: "shared",
    date: "2027-06-07",
    departure: undefined,
    participants: {
      adults: 2,
      children: 1,
      infants: 0
    },
    pickupZoneId: "hurghada",
    currency: "EUR"
  };

  test(`${id} seasonal inquiry preserves participant pricing`, () => {

    const result = quote(selection);

    assert.equal(result.status, "inquiry");
    assert.equal(result.pricing.valid, true);
    assert.equal(result.pricing.total, 77);
    assert.equal(result.breakdown, null);
    assert.equal(result.convertedTotal, null);
    assert.equal(result.priceGuaranteed, false);
    assert.equal(result.inventoryConfirmed, false);
    assert.equal(result.manualApprovalRequired, true);
    assert.equal(result.canReserve, false);
    assert.equal(result.canPay, false);
  });

  test(`${id} rejects obsolete fixed departure`, () => {

    const result = quote({
      ...selection,
      departure: referenceTime
    });

    assert.equal(result.status, "invalid");
    assert.equal(result.canReserve, false);
    assert.equal(result.canPay, false);
  });

  test(`${id} rejects infants during seasonal inquiries`, () => {

    const result = quote({
      ...selection,
      participants: {
        adults: 2,
        children: 0,
        infants: 1
      }
    });

    assert.equal(result.status, "invalid");
    assert.equal(result.canReserve, false);
    assert.equal(result.canPay, false);
  });

  test(`${id} rejects excessive participant counts`, () => {

    const result = quote({
      ...selection,
      participants: {
        adults: 17,
        children: 0,
        infants: 0
      }
    });

    assert.equal(result.status, "invalid");
    assert.equal(result.canReserve, false);
    assert.equal(result.canPay, false);
  });
}


 // Horse Riding family checkout safeguards

const horseRidingSelection = {
  tourId: "11882",
  mode: "shared",
  date: "2027-06-07",
  departure: undefined,
  participants: {
    adults: 2,
    children: 1,
    infants: 0
  },
  pickupZoneId: "hurghada",
  currency: "EUR"
};

test("Horse Riding family inquiry preserves pricing", () => {

  const result = quote(horseRidingSelection);

  assert.equal(result.status, "inquiry");
  assert.equal(result.pricing.valid, true);
  assert.equal(result.pricing.total, 147);
  assert.equal(result.breakdown, null);
  assert.equal(result.convertedTotal, null);
  assert.equal(result.priceGuaranteed, false);
  assert.equal(result.inventoryConfirmed, false);
  assert.equal(result.manualApprovalRequired, true);
  assert.equal(result.canReserve, false);
  assert.equal(result.canPay, false);
});

for (const participants of [
  { adults: 1, children: 0, infants: 1 },
  { adults: 0, children: 2, infants: 0 },
  { adults: 8, children: 9, infants: 0 }
]) {

  test(`Horse Riding rejects invalid participants ${JSON.stringify(participants)}`, () => {

    const result = quote({
      ...horseRidingSelection,
      participants
    });

    assert.equal(result.status, "invalid");
    assert.equal(result.canReserve, false);
    assert.equal(result.canPay, false);
  });
}

test("Horse Riding rejects unconfirmed fixed departure", () => {

  const result = quote({
    ...horseRidingSelection,
    departure: "09:00"
  });

  assert.equal(result.status, "invalid");
  assert.equal(result.canReserve, false);
  assert.equal(result.canPay, false);
});

for (const zone of Object.keys(standardPickupRates)) {

  for (const currency of ["EUR", "USD", "GBP"]) {

    test(
      `Mini Egypt Park production blocked | ${zone} | ${currency}`,
      () => {

        const result = quote({
          tourId: "11917",
          mode: "private",
          departure: undefined,

          participants: {
            adults: 2,
            children: 0,
            infants: 0
          },

          pickupZoneId: zone,
          currency
        });

        assert.equal(result.status, "invalid");

        assert.equal(
          result.reason,
          "Participant age validation unavailable"
        );

        assert.equal(result.breakdown, null);
        assert.equal(result.convertedTotal, null);
        assert.equal(result.canReserve, false);
        assert.equal(result.canPay, false);
      }
    );
  }
}
