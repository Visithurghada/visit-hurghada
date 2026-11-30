import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  calculateExtras
} from "../src/lib/booking-extras.ts";

const catalogue = JSON.parse(
  readFileSync(
    new URL(
      "../src/data/extras-config.json",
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

const participants = {
  adults: 2,
  children: 1,
  infants: 1
};

const models = [
  ["per-booking", 1],
  ["per-person", 4],
  ["per-adult", 2],
  ["per-child", 1],
  ["per-infant", 1],
  ["per-unit", 3]
];

const item = {
  id: "test-extra",
  name: "Test service",
  enabled: true,
  confirmed: true,
  pricingModel: "per-unit",
  unitPrice: 12.50,
  minimumQuantity: 1,
  maximumQuantity: 10
};

const config = {
  enabled: true,
  currency: "EUR",
  items: [item]
};

const selection = [
  { id: "test-extra", quantity: 2 }
];

const calculate = (
  customConfig = config,
  customSelections = selection,
  customParticipants = participants,
  mode = "private"
) =>
  calculateExtras(
    customConfig,
    mode,
    customParticipants,
    customSelections
  );

for (const mode of ["private", "shared"]) {

  for (const [pricingModel, quantity] of models) {

    for (const unitPrice of [
      0, 5, 12.50, 19.99, 100
    ]) {

      test(
        `${mode} | ${pricingModel} | ${unitPrice}`,
        () => {

          const currentConfig = {
            ...config,
            items: [{
              ...item,
              pricingModel,
              unitPrice
            }]
          };

          const selected = [{
            id: item.id,
            ...(pricingModel === "per-unit"
              ? { quantity }
              : {})
          }];

          const result = calculate(
            currentConfig,
            selected,
            participants,
            mode
          );

          const expected =
            Math.round(unitPrice * 100) *
            quantity / 100;

          assert.equal(result.valid, true);
          assert.equal(result.status, "priced");
          assert.equal(result.currency, "EUR");
          assert.equal(result.total, expected);
          assert.equal(result.lines.length, 1);
          assert.equal(
            result.lines[0].quantity,
            quantity
          );
          assert.equal(
            result.lines[0].subtotal,
            expected
          );
        }
      );
    }
  }
}

for (const [tourId, tour] of Object.entries(catalogue)) {

  test(`Production tour ${tourId} has no active extras`, () => {

    assert.equal(tour.enabled, false);
    assert.deepEqual(tour.items, []);

    const result = calculate(tour, []);

    assert.equal(result.valid, true);
    assert.equal(result.total, 0);
  });
}

test("No selected extras returns zero", () => {
  const result = calculate(config, []);

  assert.equal(result.total, 0);
  assert.deepEqual(result.lines, []);
});

test("Missing catalogue with no selection", () => {
  const result = calculateExtras(
    undefined,
    "private",
    participants,
    []
  );

  assert.equal(result.total, 0);
});

test("Missing catalogue with selection", () => {
  const result = calculateExtras(
    undefined,
    "private",
    participants,
    selection
  );

  assert.equal(result.status, "invalid");
});

test("Disabled catalogue rejects selections", () => {
  assert.equal(
    calculate({
      ...config,
      enabled: false
    }).status,
    "invalid"
  );
});

test("Unknown extra rejected", () => {
  assert.equal(
    calculate(config, [
      { id: "unknown" }
    ]).status,
    "invalid"
  );
});

test("Disabled service rejected", () => {
  assert.equal(
    calculate({
      ...config,
      items: [{
        ...item,
        enabled: false
      }]
    }).status,
    "invalid"
  );
});

test("Unconfirmed service requires inquiry", () => {
  const result = calculate({
    ...config,
    items: [{
      ...item,
      confirmed: false
    }]
  });

  assert.equal(result.status, "inquiry");
  assert.equal(result.total, null);
});

test("Duplicate selections rejected", () => {
  assert.equal(
    calculate(config, [
      ...selection,
      ...selection
    ]).status,
    "invalid"
  );
});

test("Duplicate catalogue IDs rejected", () => {
  assert.equal(
    calculate({
      ...config,
      items: [item, item]
    }).status,
    "invalid"
  );
});

test("Private-only service rejects shared mode", () => {
  assert.equal(
    calculate(
      {
        ...config,
        items: [{
          ...item,
          allowedModes: ["private"]
        }]
      },
      selection,
      participants,
      "shared"
    ).status,
    "invalid"
  );
});

test("Unsupported currency requires inquiry", () => {
  assert.equal(
    calculate({
      ...config,
      currency: "USD"
    }).status,
    "inquiry"
  );
});

for (const quantity of [
  0, -1, 1.5, 11, NaN, Infinity
]) {

  test(`Reject invalid quantity ${quantity}`, () => {

    assert.equal(
      calculate(config, [{
        id: item.id,
        quantity
      }]).status,
      "invalid"
    );
  });
}

for (const unitPrice of [
  -1, NaN, Infinity, 12.123
]) {

  test(`Reject invalid price ${unitPrice}`, () => {

    assert.equal(
      calculate({
        ...config,
        items: [{
          ...item,
          unitPrice
        }]
      }).status,
      "invalid"
    );
  });
}

test("Invalid minimum quantity rejected", () => {
  assert.equal(
    calculate({
      ...config,
      items: [{
        ...item,
        minimumQuantity: 0
      }]
    }).status,
    "invalid"
  );
});

test("Quantity below minimum rejected", () => {
  assert.equal(
    calculate({
      ...config,
      items: [{
        ...item,
        minimumQuantity: 3
      }]
    }).status,
    "invalid"
  );
});

test("Inconsistent quantity limits rejected", () => {
  assert.equal(
    calculate({
      ...config,
      items: [{
        ...item,
        minimumQuantity: 5,
        maximumQuantity: 2
      }]
    }).status,
    "invalid"
  );
});

test("Participant quantity cannot be manipulated", () => {
  assert.equal(
    calculate(
      {
        ...config,
        items: [{
          ...item,
          pricingModel: "per-person"
        }]
      },
      [{
        id: item.id,
        quantity: 1
      }]
    ).status,
    "invalid"
  );
});

test("Child service requires children", () => {
  assert.equal(
    calculate(
      {
        ...config,
        items: [{
          ...item,
          pricingModel: "per-child"
        }]
      },
      [{ id: item.id }],
      {
        adults: 2,
        children: 0,
        infants: 0
      }
    ).status,
    "invalid"
  );
});

test("At least one adult required", () => {
  assert.equal(
    calculate(
      config,
      selection,
      {
        adults: 0,
        children: 2,
        infants: 0
      }
    ).status,
    "invalid"
  );
});

test("Negative participant count rejected", () => {
  assert.equal(
    calculate(
      config,
      selection,
      {
        adults: 2,
        children: -1,
        infants: 0
      }
    ).status,
    "invalid"
  );
});

test("Multiple extras calculated together", () => {

  const result = calculate(
    {
      ...config,
      items: [
        {
          ...item,
          id: "photo",
          pricingModel: "per-booking",
          unitPrice: 25
        },
        {
          ...item,
          id: "equipment",
          pricingModel: "per-adult",
          unitPrice: 10
        }
      ]
    },
    [
      { id: "photo" },
      { id: "equipment" }
    ]
  );

  assert.equal(result.valid, true);
  assert.equal(result.total, 45);
  assert.equal(result.lines.length, 2);
});

test("Invalid service prevents partial quotation", () => {

  const result = calculate(config, [
    ...selection,
    { id: "unknown" }
  ]);

  assert.equal(result.valid, false);
  assert.equal(result.total, null);
  assert.deepEqual(result.lines, []);
});

test("Unsupported pricing model rejected", () => {
  assert.equal(
    calculate({
      ...config,
      items: [{
        ...item,
        pricingModel: "unsupported"
      }]
    }).status,
    "invalid"
  );
});

test("Monetary overflow rejected", () => {
  assert.equal(
    calculate(
      {
        ...config,
        items: [{
          ...item,
          unitPrice: 1000000000,
          maximumQuantity: 1000000000
        }]
      },
      [{
        id: item.id,
        quantity: 1000000000
      }]
    ).status,
    "invalid"
  );
});

test("Extras support enabled", () => {
  assert.equal(checkout.extras.supported, true);
  assert.equal(checkout.extras.optional, true);
});

test("Live checkout remains disabled", () => {
  assert.equal(checkout.checkoutEnabled, false);
});
