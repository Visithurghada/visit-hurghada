import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  calculateDiscount
} from "../src/lib/booking-discounts.ts";

const production = JSON.parse(
  readFileSync(
    new URL(
      "../src/data/promotions-config.json",
      import.meta.url
    ),
    "utf8"
  )
);

const checkout = JSON.parse(
  readFileSync(
    new URL(
      "../src/data/checkout-config.json",
      import.meta.url
    ),
    "utf8"
  )
);

const promotion = {
  code: "TEST10",
  enabled: true,
  confirmed: true,
  type: "percentage",
  value: 10
};

const config = {
  enabled: true,
  currency: "EUR",
  codes: [promotion]
};

const base = {
  code: "TEST10",
  tourId: "3072",
  mode: "shared",
  tourSubtotal: 200,
  now: new Date("2027-06-01T12:00:00Z")
};

const calculate = (
  input = {},
  overrides = {}
) =>
  calculateDiscount(
    {
      ...config,
      codes: [{
        ...promotion,
        ...overrides
      }]
    },
    { ...base, ...input }
  );

for (const mode of ["private", "shared"]) {

  for (const subtotal of [
    0, 25, 99, 198, 258, 500
  ]) {

    for (const percentage of [
      5, 10, 12.5, 20, 100
    ]) {

      test(
        `${mode} | ${subtotal} EUR | ${percentage}%`,
        () => {

          const result = calculate(
            {
              mode,
              tourSubtotal: subtotal
            },
            { value: percentage }
          );

          const expected = Math.round(
            subtotal * percentage
          ) / 100;

          assert.equal(result.valid, true);
          assert.equal(result.status, "applied");
          assert.equal(result.discount, expected);

          assert.equal(
            result.discountedTourSubtotal,
            (
              Math.round(subtotal * 100) -
              Math.round(expected * 100)
            ) / 100
          );
        }
      );
    }
  }
}

for (const subtotal of [
  0, 10, 25, 100, 198, 500
]) {

  for (const fixed of [
    5, 12.50, 25, 100, 1000
  ]) {

    test(
      `Fixed ${fixed} EUR | subtotal ${subtotal}`,
      () => {

        const result = calculate(
          { tourSubtotal: subtotal },
          {
            type: "fixed",
            value: fixed
          }
        );

        assert.equal(result.valid, true);

        assert.equal(
          result.discount,
          Math.min(subtotal, fixed)
        );

        assert.ok(
          result.discountedTourSubtotal >= 0
        );
      }
    );
  }
}

test("No promotional code", () => {
  const result = calculate({ code: null });

  assert.equal(result.status, "none");
  assert.equal(result.discount, 0);
  assert.equal(result.discountedTourSubtotal, 200);
});

test("Whitespace-only code treated as no code", () => {
  assert.equal(
    calculate({ code: "   " }).status,
    "none"
  );
});

test("Case insensitive code", () => {
  assert.equal(
    calculate({ code: " test10 " }).discount,
    20
  );
});

test("Unknown promotional code", () => {
  assert.equal(
    calculate({ code: "UNKNOWN" }).status,
    "invalid"
  );
});

test("Invalid code format", () => {
  assert.equal(
    calculate({ code: "TEST 10!" }).status,
    "invalid"
  );
});

test("Disabled promotional code", () => {
  assert.equal(
    calculate({}, {
      enabled: false
    }).status,
    "invalid"
  );
});

test("Unconfirmed promotional code", () => {
  assert.equal(
    calculate({}, {
      confirmed: false
    }).status,
    "invalid"
  );
});

test("Minimum booking value not reached", () => {
  assert.equal(
    calculate(
      { tourSubtotal: 99 },
      { minimumTourSubtotal: 100 }
    ).status,
    "invalid"
  );
});

test("Exact minimum booking value accepted", () => {
  assert.equal(
    calculate(
      { tourSubtotal: 100 },
      { minimumTourSubtotal: 100 }
    ).discount,
    10
  );
});

test("Maximum percentage discount enforced", () => {
  assert.equal(
    calculate({}, {
      value: 50,
      maximumDiscount: 30
    }).discount,
    30
  );
});

test("Maximum fixed discount enforced", () => {
  assert.equal(
    calculate({}, {
      type: "fixed",
      value: 100,
      maximumDiscount: 30
    }).discount,
    30
  );
});

test("Allowed tour accepted", () => {
  assert.equal(
    calculate({}, {
      allowedTourIds: ["3072"]
    }).status,
    "applied"
  );
});

test("Restricted tour rejected", () => {
  assert.equal(
    calculate({}, {
      allowedTourIds: ["11714"]
    }).status,
    "invalid"
  );
});

test("Allowed booking mode accepted", () => {
  assert.equal(
    calculate({}, {
      allowedModes: ["shared"]
    }).status,
    "applied"
  );
});

test("Restricted booking mode rejected", () => {
  assert.equal(
    calculate({}, {
      allowedModes: ["private"]
    }).status,
    "invalid"
  );
});

test("Future campaign rejected", () => {
  assert.equal(
    calculate({}, {
      startsAt: "2027-06-02T00:00:00Z"
    }).status,
    "invalid"
  );
});

test("Campaign accepted at exact start", () => {
  assert.equal(
    calculate({}, {
      startsAt: "2027-06-01T12:00:00Z"
    }).status,
    "applied"
  );
});

test("Expired campaign rejected", () => {
  assert.equal(
    calculate({}, {
      expiresAt: "2027-05-31T23:59:59Z"
    }).status,
    "invalid"
  );
});

test("Campaign expires at exact expiration", () => {
  assert.equal(
    calculate({}, {
      expiresAt: "2027-06-01T12:00:00Z"
    }).status,
    "invalid"
  );
});

test("One millisecond before expiration accepted", () => {
  assert.equal(
    calculate(
      {
        now: new Date(
          "2027-06-01T11:59:59.999Z"
        )
      },
      {
        expiresAt: "2027-06-01T12:00:00Z"
      }
    ).status,
    "applied"
  );
});

test("Invalid campaign period rejected", () => {
  assert.equal(
    calculate({}, {
      startsAt: "2027-06-03T00:00:00Z",
      expiresAt: "2027-06-02T00:00:00Z"
    }).status,
    "invalid"
  );
});

test("Invalid calendar date rejected", () => {
  assert.equal(
    calculate({}, {
      startsAt: "2027-02-30T00:00:00Z"
    }).status,
    "invalid"
  );
});

test("Timezone-free campaign date rejected", () => {
  assert.equal(
    calculate({}, {
      startsAt: "2027-06-01T00:00:00"
    }).status,
    "invalid"
  );
});

for (const value of [
  -1, 0, 101, NaN, Infinity, 10.123
]) {

  test(`Invalid percentage ${value}`, () => {

    assert.equal(
      calculate({}, { value }).status,
      "invalid"
    );
  });
}

for (const value of [
  -1, 0, NaN, Infinity, 12.123
]) {

  test(`Invalid fixed discount ${value}`, () => {

    assert.equal(
      calculate({}, {
        type: "fixed",
        value
      }).status,
      "invalid"
    );
  });
}

for (const tourSubtotal of [
  -1, NaN, Infinity, 100.123
]) {

  test(`Invalid subtotal ${tourSubtotal}`, () => {

    assert.equal(
      calculate({ tourSubtotal }).status,
      "invalid"
    );
  });
}

test("Invalid maximum discount rejected", () => {
  assert.equal(
    calculate({}, {
      maximumDiscount: -1
    }).status,
    "invalid"
  );
});

test("Invalid minimum booking value rejected", () => {
  assert.equal(
    calculate({}, {
      minimumTourSubtotal: -1
    }).status,
    "invalid"
  );
});

test("Unsupported discount type rejected", () => {
  assert.equal(
    calculate({}, {
      type: "unsupported"
    }).status,
    "invalid"
  );
});

test("Fractional-cent discount rounds correctly", () => {
  const result = calculate(
    { tourSubtotal: 37.51 },
    { value: 50 }
  );

  assert.equal(result.discount, 18.76);
  assert.equal(result.discountedTourSubtotal, 18.75);
});

test("Duplicate normalized codes rejected", () => {
  const result = calculateDiscount(
    {
      ...config,
      codes: [
        promotion,
        {
          ...promotion,
          code: "test10"
        }
      ]
    },
    base
  );

  assert.equal(result.status, "invalid");
});

test("Unsupported promotions currency", () => {
  assert.equal(
    calculateDiscount(
      {
        ...config,
        currency: "USD"
      },
      base
    ).status,
    "invalid"
  );
});

test("Invalid calculation date", () => {
  assert.equal(
    calculate({
      now: new Date("invalid")
    }).status,
    "invalid"
  );
});

test("Production promotions disabled", () => {
  assert.equal(production.enabled, false);
  assert.deepEqual(production.codes, []);
});

test("Production rejects promotional codes", () => {
  assert.equal(
    calculateDiscount(
      production,
      base
    ).status,
    "invalid"
  );
});

test("Production permits checkout without code", () => {
  const result = calculateDiscount(
    production,
    {
      ...base,
      code: null
    }
  );

  assert.equal(result.status, "none");
  assert.equal(result.discount, 0);
});

test("Discount policy applies to tour subtotal only", () => {
  assert.equal(
    checkout.discounts.calculationBasis,
    "tour-subtotal"
  );

  assert.equal(
    checkout.discounts.stackingAllowed,
    false
  );
});

test("Live checkout remains disabled", () => {
  assert.equal(checkout.checkoutEnabled, false);
});
