import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  calculateCheckout
} from "../src/lib/booking-checkout.ts";

function read(name) {
  return JSON.parse(
    readFileSync(`src/data/${name}.json`, "utf8")
  );
}

const dependencies = {
  checkout: read("checkout-config"),
  policies: read("booking-policies"),
  tours: read("booking-config"),
  pickup: read("pickup-config"),
  extras: read("extras-config"),
  promotions: read("promotions-config"),
  participantAges: read("participant-age-config"),
  ageExtras: read("age-pricing-config")
};

const tourId = "11917";
const ticketId = "mini-egypt-park-admission";

const now = new Date("2027-01-01T10:00:00Z");
const date = "2027-02-01";

const preview = {
  previewAgePricing: true
};

function input(
  ages = [30, 8],
  includeTickets = true,
  overrides = {}
) {
  return {
    tourId,
    mode: "private",
    date,
    participants: {
      adults: ages.filter(age => age >= 18).length,
      children: ages.filter(
        age => age >= 1 && age < 18
      ).length,
      infants: ages.filter(age => age < 1).length
    },
    pickupZoneId: "hurghada",
    participantAges: ages,
    extras: [],
    ageExtras: includeTickets
      ? [{ id: ticketId }]
      : [],
    promotionalCode: null,
    currency: "EUR",
    ...overrides
  };
}

function quote(
  selection,
  options = preview,
  config = dependencies
) {
  return calculateCheckout(
    config,
    selection,
    now,
    options
  );
}

// Synthetic fixed departure for testing the priced branch.
// Does not modify the actual experience configuration.

function scheduledConfig() {
  const config = structuredClone(dependencies);

  config.tours[tourId].availability = {
    timezone: "Africa/Cairo",
    operatingDays: [
      "MO", "TU", "WE", "TH", "FR", "SA", "SU"
    ],
    departureTimes: ["10:00"],
    departurePeriods: []
  };

  return config;
}

const cases = [
  [[30,35],false,20,0,20],
  [[30,35],true,20,60,80],
  [[30,3],true,20,30,50],
  [[30,8],true,20,45,65],
  [[30,17],true,20,60,80],
  [[30,35,4,8],true,40,75,115],
  [[30,35,6,11],true,40,90,130],
  [Array(16).fill(30),true,160,480,640]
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
    `Scheduled preview ${ages.join(",")} = EUR ${total}`,
    () => {

      const result = quote(
        input(ages, tickets, {
          departure: "10:00"
        }),
        preview,
        scheduledConfig()
      );

      assert.equal(
        result.status,
        "priced",
        result.reason
      );

      assert.equal(result.valid, true);
      assert.equal(
        result.breakdown.tourSubtotal,
        transport
      );

      assert.equal(
        result.breakdown.extrasSubtotal,
        admission
      );

      assert.equal(result.breakdown.total, total);
      assert.equal(result.convertedTotal, total);
      assert.equal(result.ageExtras.total, admission);

      assert.equal(result.canReserve, false);
      assert.equal(result.canPay, false);
      assert.equal(result.priceGuaranteed, false);
      assert.equal(result.inventoryConfirmed, false);
    }
  );

  test(
    `Actual inquiry ${ages.join(",")} retains component prices`,
    () => {

      const result = quote(
        input(ages, tickets)
      );

      assert.equal(
        result.status,
        "inquiry",
        result.reason
      );

      assert.equal(result.pricing.total, transport);
      assert.equal(result.ageExtras.total, admission);

      assert.equal(result.breakdown, null);
      assert.equal(result.convertedTotal, null);
      assert.equal(result.priceGuaranteed, false);
      assert.equal(result.canReserve, false);
      assert.equal(result.canPay, false);
    }
  );
}

test("Pickup surcharge combined exactly once", () => {

  const result = quote(
    input([30,35,4,8], true, {
      departure: "10:00",
      pickupZoneId: "el-gouna"
    }),
    preview,
    scheduledConfig()
  );

  assert.equal(result.status, "priced", result.reason);
  assert.equal(result.breakdown.tourSubtotal, 40);
  assert.equal(result.breakdown.extrasSubtotal, 75);
  assert.equal(result.breakdown.pickupSubtotal, 15);
  assert.equal(result.breakdown.total, 130);
});

for (const currency of ["USD", "GBP"]) {

  test(`Combined quotation converted to ${currency}`, () => {

    const result = quote(
      input([30,8], true, {
        departure: "10:00",
        currency
      }),
      preview,
      scheduledConfig()
    );

    assert.equal(result.status, "priced", result.reason);
    assert.equal(result.breakdown.total, 65);
    assert.ok(result.exchangeRate > 0);

    assert.equal(
      result.convertedTotal,
      Math.round(
        65 * result.exchangeRate * 100
      ) / 100
    );

    assert.equal(result.exchangeRateLocked, false);
  });
}

const invalidCases = [
  [
    "Missing participant ages",
    input([30,8], true, {
      participantAges: undefined
    })
  ],
  [
    "Missing ages without tickets",
    input([30,8], false, {
      participantAges: undefined
    })
  ],
  [
    "Participant below minimum age",
    input([30,0], false)
  ],
  [
    "No actual adult",
    input([12,17], true)
  ],
  [
    "Age category mismatch",
    input([30,17], true, {
      participants: {
        adults: 2,
        children: 0,
        infants: 0
      }
    })
  ],
  [
    "Duplicate ticket selection",
    input([30,8], true, {
      ageExtras: [
        { id: ticketId },
        { id: ticketId }
      ]
    })
  ],
  [
    "Manual ticket quantity",
    input([30,8], true, {
      ageExtras: [
        { id: ticketId, quantity: 2 }
      ]
    })
  ],
  [
    "Unknown age extra",
    input([30,8], true, {
      ageExtras: [
        { id: "unknown-ticket" }
      ]
    })
  ],
  [
    "Cross-catalogue duplicate",
    input([30,8], true, {
      extras: [
        { id: ticketId, quantity: 2 }
      ]
    })
  ],
  [
    "Invalid age selection structure",
    input([30,8], true, {
      ageExtras: "invalid"
    })
  ],
  [
    "Invalid participant age structure",
    input([30,8], true, {
      participantAges: "invalid"
    })
  ]
];

for (const [name, selection] of invalidCases) {

  test(name, () => {

    const result = quote(selection);

    assert.equal(
      result.status,
      "invalid",
      result.reason
    );

    assert.equal(result.breakdown, null);
    assert.equal(result.canReserve, false);
    assert.equal(result.canPay, false);
  });
}

test("Production rejects inactive age extras", () => {

  const result = quote(
    input([30,8]),
    {}
  );

  assert.equal(result.status, "invalid");
});

test("Customer input cannot activate preview", () => {

  const result = quote(
    input([30,8], true, {
      previewAgePricing: true
    }),
    {}
  );

  assert.equal(result.status, "invalid");
});

test("Preview rejected when checkout enabled", () => {

  const config = structuredClone(dependencies);

  config.checkout.checkoutEnabled = true;

  const result = quote(
    input([30,8]),
    preview,
    config
  );

  assert.equal(result.status, "invalid");
});

test("Unconfirmed admission rejected in preview", () => {

  const config = structuredClone(dependencies);

  config.ageExtras
    .experiences[tourId]
    .items[0]
    .confirmed = false;

  const result = quote(
    input([30,8]),
    preview,
    config
  );

  assert.equal(result.status, "invalid");
});

test("Production activation flags remain disabled", () => {

  assert.equal(
    dependencies.checkout.checkoutEnabled,
    false
  );

  assert.equal(
    dependencies.policies.liveReservationsEnabled,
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

  assert.equal(
    dependencies.tours[tourId].bookingEnabled,
    false
  );
});

test("Missing mandatory age catalogue rejected", () => {
  const config = structuredClone(dependencies);

  delete config.participantAges;

  const result = quote(
    input([30,8], false, {
      participantAges: undefined
    }),
    preview,
    config
  );

  assert.equal(result.status, "invalid");
});

test("Missing experience age policy rejected", () => {
  const config = structuredClone(dependencies);

  delete config.participantAges.experiences[tourId];

  const result = quote(
    input([30,8], false, {
      participantAges: undefined
    }),
    preview,
    config
  );

  assert.equal(result.status, "invalid");
});

test("Mandatory age verification cannot become optional", () => {
  const config = structuredClone(dependencies);

  config.participantAges
    .experiences[tourId]
    .required = false;

  const result = quote(
    input([30,8], false),
    preview,
    config
  );

  assert.equal(result.status, "invalid");
});

test("Disabled mandatory age collection rejects omitted ages", () => {
  const result = quote(
    input([30,8], false, {
      participantAges: undefined
    }),
    {}
  );

  assert.equal(result.status, "invalid");
});

test("Missing age policy field rejected", () => {
  const config = structuredClone(dependencies);

  delete config.participantAges
    .experiences[tourId]
    .policy.minimumAge;

  const result = quote(
    input([30,8], false),
    preview,
    config
  );

  assert.equal(result.status, "invalid");
});

test("Checkout policy inquiry cannot bypass age validation", () => {
  const config = structuredClone(dependencies);

  config.checkout.bookingConfirmation = "automatic";

  const result = quote(
    input([30,8], false, {
      participantAges: undefined
    }),
    preview,
    config
  );

  assert.equal(result.status, "invalid");
});

test("Transportation only does not require admission catalogue", () => {
  const config = structuredClone(dependencies);

  delete config.ageExtras;

  const result = quote(
    input([30,8], false),
    preview,
    config
  );

  assert.equal(result.status, "inquiry");
  assert.equal(result.pricing.total, 20);
  assert.equal(result.ageExtras.total, 0);
});

test("Admission requires its own catalogue", () => {
  const config = structuredClone(dependencies);

  delete config.ageExtras;

  const result = quote(
    input([30,8], true),
    preview,
    config
  );

  assert.equal(result.status, "invalid");
});

// PRIVATE DOLPHIN SPEEDBOAT

function dolphinInput(
  ages = [30, 35],
  overrides = {}
) {
  return {
    tourId: "12718",
    mode: "private",
    date,
    departure: "08:00",
    participants: {
      adults: ages.filter(a => a >= 18).length,
      children: ages.filter(a => a >= 3 && a < 18).length,
      infants: ages.filter(a => a < 3).length
    },
    pickupZoneId: "hurghada",
    participantAges: ages,
    extras: [],
    ageExtras: [],
    promotionalCode: null,
    currency: "EUR",
    ...overrides
  };
}

const dolphinCases = [
  [[25,30],120],
  [[25,30,3],180],
  [[25,30,17],180],
  [[25,30,3,8],240],
  [[25,30,3,8,12,17],360],
  [[25,30,35,40,45,50],360]
];

for (const [ages, total] of dolphinCases) {
  for (const departure of ["08:00", "13:00"]) {

    test(
      `Dolphin ${ages.join(",")} | ${departure} | EUR ${total}`,
      () => {
        const result = quote(
          dolphinInput(ages, { departure })
        );

        assert.equal(result.status, "priced", result.reason);
        assert.equal(result.valid, true);
        assert.equal(result.breakdown.tourSubtotal, total);
        assert.equal(result.breakdown.extrasSubtotal, 0);
        assert.equal(result.breakdown.total, total);
        assert.equal(result.ageExtras.total, 0);
        assert.equal(result.convertedTotal, total);
        assert.equal(result.canReserve, false);
        assert.equal(result.canPay, false);
        assert.equal(result.priceGuaranteed, false);
        assert.equal(result.inventoryConfirmed, false);
      }
    );
  }
}

const dolphinInvalidCases = [
  ["One adult", dolphinInput([30])],
  ["One adult and child", dolphinInput([30,8])],
  ["Child below minimum age", dolphinInput([30,35,2])],
  ["Infant participation", dolphinInput([30,35,0])],
  ["Seven participants", dolphinInput(Array(7).fill(30))],
  ["Missing ages", dolphinInput([30,35], {
    participantAges: undefined
  })],
  ["Missing departure", dolphinInput([30,35], {
    departure: undefined
  })],
  ["Unsupported departure", dolphinInput([30,35], {
    departure: "10:00"
  })],
  ["Obsolete departure period", dolphinInput([30,35], {
    departure: "morning"
  })],
  ["Age category mismatch", dolphinInput([30,35], {
    participantAges: [30,17]
  })],
  ["Admission ticket injection", dolphinInput([30,35], {
    ageExtras: [{ id: ticketId }]
  })],
  ["Shared booking", dolphinInput([30,35], {
    mode: "shared"
  })]
];

for (const [name, selection] of dolphinInvalidCases) {

  test(`Dolphin rejects: ${name}`, () => {

    const result = quote(selection);

    assert.equal(result.status, "invalid", result.reason);
    assert.equal(result.breakdown, null);
    assert.equal(result.canReserve, false);
    assert.equal(result.canPay, false);
  });
}

test("Dolphin requires no admission catalogue", () => {
  const config = structuredClone(dependencies);

  delete config.ageExtras;

  const result = quote(
    dolphinInput(),
    preview,
    config
  );

  assert.equal(result.status, "priced", result.reason);
  assert.equal(result.breakdown.total, 120);
});

test("Dolphin missing age catalogue rejected", () => {
  const config = structuredClone(dependencies);

  delete config.participantAges;

  const result = quote(
    dolphinInput(),
    preview,
    config
  );

  assert.equal(result.status, "invalid");
});

test("Dolphin missing experience age policy rejected", () => {
  const config = structuredClone(dependencies);

  delete config.participantAges.experiences["12718"];

  const result = quote(
    dolphinInput(),
    preview,
    config
  );

  assert.equal(result.status, "invalid");
});

test("Dolphin mandatory age policy cannot be optional", () => {
  const config = structuredClone(dependencies);

  config.participantAges.experiences["12718"].required = false;

  const result = quote(
    dolphinInput(),
    preview,
    config
  );

  assert.equal(result.status, "invalid");
});

test("Dolphin production rejects inactive age validation", () => {
  const result = quote(dolphinInput(), {});

  assert.equal(result.status, "invalid");
});

test("Dolphin customer cannot authorize preview", () => {
  const result = quote(
    dolphinInput([30,35], {
      previewAgePricing: true
    }),
    {}
  );

  assert.equal(result.status, "invalid");
});

test("Dolphin preview rejected when checkout enabled", () => {
  const config = structuredClone(dependencies);

  config.checkout.checkoutEnabled = true;

  const result = quote(
    dolphinInput(),
    preview,
    config
  );

  assert.equal(result.status, "invalid");
});

const dolphinPickupRates = {
  hurghada: 0,
  "el-gouna": 5,
  "sahl-hasheesh": 5,
  "makadi-bay": 5,
  "soma-bay": 10,
  safaga: 15
};

for (const [zone, rate] of Object.entries(dolphinPickupRates)) {

  test(`Dolphin pickup: ${zone}`, () => {

    const result = quote(
      dolphinInput([30,35,8,12], {
        pickupZoneId: zone
      })
    );

    assert.equal(result.status, "priced", result.reason);
    assert.equal(result.breakdown.tourSubtotal, 240);
    assert.equal(result.breakdown.pickupSubtotal, rate * 3);
    assert.equal(result.breakdown.total, 240 + rate * 3);
  });
}

for (const currency of ["USD", "GBP"]) {

  test(`Dolphin currency conversion: ${currency}`, () => {

    const result = quote(
      dolphinInput([30,35], { currency })
    );

    assert.equal(result.status, "priced", result.reason);
    assert.equal(result.breakdown.total, 120);
    assert.ok(result.exchangeRate > 0);

    assert.equal(
      result.convertedTotal,
      Math.round(120 * result.exchangeRate * 100) / 100
    );

    assert.equal(result.exchangeRateLocked, false);
  });
}

test("Dolphin production safeguards remain disabled", () => {
  assert.equal(dependencies.checkout.checkoutEnabled, false);
  assert.equal(dependencies.policies.liveReservationsEnabled, false);
  assert.equal(dependencies.tours["12718"].bookingEnabled, false);
  assert.equal(dependencies.participantAges.enabled, false);
  assert.equal(
    dependencies.participantAges.experiences["12718"].enabled,
    false
  );
});
