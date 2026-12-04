import { readFileSync as readPickupConfigFile } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  calculatePickup
} from "../src/lib/booking-pickup.ts";

const readJSON = filename =>
  JSON.parse(
    readFileSync(
      new URL(
        `../src/data/${filename}`,
        import.meta.url
      ),
      "utf8"
    )
  );

const checkout = readJSON("checkout-config.json");
const catalogue = readJSON("booking-config.json");
const pickup = readJSON("pickup-config.json");

const global = checkout.pickup;

const standardRates = {
  "hurghada": 0,
  "el-gouna": 5,
  "sahl-hasheesh": 5,
  "makadi-bay": 5,
  "soma-bay": 10,
  "safaga": 15
};

const luxorSharedRates = {
  "hurghada": 0,
  "el-gouna": 5,
  "sahl-hasheesh": 5,
  "makadi-bay": 0,
  "soma-bay": 5,
  "safaga": 0
};

const groups = [
  { adults: 1, children: 0, infants: 0 },
  { adults: 2, children: 0, infants: 0 },
  { adults: 2, children: 1, infants: 0 },
  { adults: 2, children: 2, infants: 1 },
  { adults: 4, children: 2, infants: 2 }
];

for (const [id, tour] of Object.entries(pickup)) {

  for (const mode of ["private", "shared"]) {

    if (!catalogue[id][mode].enabled) {
      continue;
    }

    for (
      const [zoneId, standardRate]
      of Object.entries(standardRates)
    ) {

      const rate =
        id === "3072"
          ? mode === "private"
            ? 0
            : luxorSharedRates[zoneId]
          : standardRate;

      for (const group of groups) {

        const expected =
          rate * group.adults +
          rate * 0.5 * group.children;

        test(
          `${id} | ${mode} | ${zoneId} | ` +
          `A:${group.adults} ` +
          `C:${group.children} ` +
          `I:${group.infants} = ${expected}`,
          () => {

            const result = calculatePickup(
              global,
              tour,
              mode,
              zoneId,
              group
            );

            assert.equal(result.valid, true);
            assert.equal(result.currency, "EUR");
            assert.equal(result.total, expected);
            assert.equal(result.adultRate, rate);
            assert.equal(result.childRate, rate / 2);
            assert.equal(result.infantRate, 0);

            assert.equal(
              result.status,
              expected === 0 ? "included" : "priced"
            );
          }
        );
      }
    }
  }
}

const guests = {
  adults: 2,
  children: 1,
  infants: 1
};

test("Unknown pickup zone requires inquiry", () => {
  const result = calculatePickup(
    global, pickup["11714"],
    "shared", "unknown", guests
  );

  assert.equal(result.status, "inquiry");
  assert.equal(result.total, null);
});

test("Missing pickup zone requires inquiry", () => {
  const result = calculatePickup(
    global, pickup["11714"],
    "shared", null, guests
  );

  assert.equal(result.status, "inquiry");
  assert.equal(result.total, null);
});

test("Missing tour configuration requires inquiry", () => {
  const result = calculatePickup(
    global, undefined,
    "shared", "hurghada", guests
  );

  assert.equal(result.status, "inquiry");
});

test("Unconfirmed pickup requires inquiry", () => {
  const result = calculatePickup(
    global,
    { ...pickup["11714"], confirmed: false },
    "shared", "hurghada", guests
  );

  assert.equal(result.status, "inquiry");
});

test("Excluded pickup zone requires inquiry", () => {
  const result = calculatePickup(
    global,
    {
      ...pickup["11714"],
      allowedZones: ["hurghada"]
    },
    "shared", "safaga", guests
  );

  assert.equal(result.status, "inquiry");
});

test("Included pickup model", () => {
  const result = calculatePickup(
    global,
    {
      ...pickup["11714"],
      model: "included"
    },
    "shared", "safaga", guests
  );

  assert.equal(result.valid, true);
  assert.equal(result.total, 0);
});

test("Pickup not offered", () => {
  const result = calculatePickup(
    global,
    {
      ...pickup["11714"],
      model: "not-offered"
    },
    "shared", null, guests
  );

  assert.equal(result.valid, true);
  assert.equal(result.total, 0);
  assert.equal(result.hotelNameRequired, false);
});

test("Missing custom tariff requires inquiry", () => {
  const result = calculatePickup(
    global,
    {
      ...pickup["11714"],
      model: "custom",
      customZoneRates: {}
    },
    "shared", "safaga", guests
  );

  assert.equal(result.status, "inquiry");
  assert.equal(result.total, null);
});

test("Negative pickup tariff rejected", () => {
  const result = calculatePickup(
    global,
    {
      ...pickup["11714"],
      model: "custom",
      customZoneRates: { safaga: -5 }
    },
    "shared", "safaga", guests
  );

  assert.equal(result.status, "invalid");
});

test("Unsupported surcharge basis requires inquiry", () => {
  const result = calculatePickup(
    global,
    {
      ...pickup["11714"],
      surchargeBasis: "per-vehicle"
    },
    "shared", "safaga", guests
  );

  assert.equal(result.status, "inquiry");
});

test("Unconfirmed standard rates require inquiry", () => {
  const result = calculatePickup(
    {
      ...global,
      zonePricingConfirmed: false
    },
    pickup["11714"],
    "shared", "safaga", guests
  );

  assert.equal(result.status, "inquiry");
});

test("Tour-specific child multiplier overrides default", () => {
  const result = calculatePickup(
    global,
    {
      ...pickup["11714"],
      participantMultipliers: {
        adults: 1,
        children: 0,
        infants: 0
      }
    },
    "shared", "safaga", guests
  );

  assert.equal(result.total, 30);
});

test("Pickup breakdown matches total", () => {
  const result = calculatePickup(
    global, pickup["11714"],
    "shared", "safaga", guests
  );

  assert.equal(result.adultSubtotal, 30);
  assert.equal(result.childSubtotal, 7.5);
  assert.equal(result.infantSubtotal, 0);
  assert.equal(result.total, 37.5);
});

const invalidGroups = [
  { adults: 0, children: 1, infants: 0 },
  { adults: -1, children: 0, infants: 0 },
  { adults: 1.5, children: 0, infants: 0 },
  { adults: 2, children: -1, infants: 0 },
  { adults: 2, children: 0, infants: -1 },
  { adults: 2, children: 0.5, infants: 0 },
  { adults: NaN, children: 0, infants: 0 },
  { adults: Infinity, children: 0, infants: 0 }
];

for (const [index, group] of invalidGroups.entries()) {
  test(`Invalid participant group ${index + 1}`, () => {

    const result = calculatePickup(
      global, pickup["11714"],
      "shared", "safaga", group
    );

    assert.equal(result.valid, false);
    assert.equal(result.status, "invalid");
    assert.equal(result.total, null);
  });
}

test("15 standard pickup configurations confirmed and liveaboard requires individual confirmation", () => {
  const configurations = JSON.parse(
    readPickupConfigFile("src/data/pickup-config.json", "utf8")
  );

  assert.equal(Object.keys(configurations).length, 16);

  const confirmed = Object.entries(configurations)
    .filter(([id, entry]) => entry.confirmed === true);

  const unconfirmed = Object.entries(configurations)
    .filter(([id, entry]) => entry.confirmed === false);

  assert.equal(confirmed.length, 15);
  assert.equal(unconfirmed.length, 1);

  assert.deepEqual(
    unconfirmed.map(([id]) => id),
    ["11911"]
  );

  assert.equal(configurations["11911"].confirmed, false);
});

test("Floating Resort remains inquiry only", () => {
  assert.equal(
    catalogue["11911"].private.enabled,
    false
  );

  assert.equal(
    catalogue["11911"].shared.enabled,
    false
  );
});

test("Live checkout remains disabled", () => {
  assert.equal(checkout.checkoutEnabled, false);
});
