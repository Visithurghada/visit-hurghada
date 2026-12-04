import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  calculatePrice
} from "../src/lib/booking-pricing.ts";

import {
  canAdjustParticipant
} from "../src/lib/booking-participant-selection.ts";

const catalogue = JSON.parse(
  readFileSync(
    new URL(
      "../src/data/booking-config.json",
      import.meta.url
    ),
    "utf8"
  )
);

const guests = (
  adults,
  children = 0,
  infants = 0
) => ({ adults, children, infants });

function adjust(
  id, mode, group, category, step
) {
  return canAdjustParticipant(
    catalogue[id],
    mode,
    group,
    category,
    step
  );
}

// Minimum adult safeguards

for (const id of ["12718", "vh-000001"]) {
  test(`${id}: two adults are mandatory`, () => {
    const result = calculatePrice(
      catalogue[id],
      "private",
      guests(1, 2)
    );

    assert.equal(result.valid, false);
    assert.equal(
      result.error,
      "At least 2 adults are required"
    );
  });

  test(`${id}: cannot reduce below two adults`, () => {
    assert.equal(
      adjust(id, "private", guests(2), "adults", -1),
      false
    );
  });

  test(`${id}: children can be added`, () => {
    assert.equal(
      adjust(id, "private", guests(2), "children", 1),
      true
    );
  });
}

test("Minimum adults enforced independently of tiers", () => {
  const config = structuredClone(catalogue["11464"]);

  config.participantRules = {
    minimumAdults: 2
  };

  assert.equal(
    calculatePrice(config, "private", guests(1, 1)).valid,
    false
  );
});

// Unsupported infants

for (const [id, mode, adults] of [
  ["12718", "private", 2],
  ["11917", "private", 2],
  ["11809", "shared", 1],
  ["11821", "shared", 1],
  ["11851", "shared", 1],
  ["11857", "shared", 1],
  ["11882", "shared", 1]
]) {
  test(`${id}: infant addition disabled`, () => {
    assert.equal(
      adjust(id, mode, guests(adults), "infants", 1),
      false
    );
  });
}

// Free infants remain available

for (const [id, mode, adults] of [
  ["vh-000001", "private", 2],
  ["11714", "shared", 1],
  ["11728", "shared", 1],
  ["3072", "shared", 1]
]) {
  test(`${id}: free infant addition permitted`, () => {
    assert.equal(
      adjust(id, mode, guests(adults), "infants", 1),
      true
    );
  });
}

// Explicit eligibility rules override configured rates

for (const [category, rule, group] of [
  ["children", "childrenAllowed", guests(2, 1)],
  ["infants", "infantsAllowed", guests(2, 0, 1)]
]) {
  test(`Explicit ${rule} restriction enforced`, () => {
    const config = structuredClone(catalogue["11464"]);

    config.participantRules = {
      [rule]: false
    };

    assert.equal(
      calculatePrice(config, "private", group).valid,
      false
    );

    assert.equal(
      canAdjustParticipant(
        config,
        "private",
        guests(2),
        category,
        1
      ),
      false
    );
  });
}

// Mini Egypt Park

test("Mini Egypt Park: one adult can add one child", () => {
  assert.equal(
    adjust("11917", "private", guests(1), "children", 1),
    true
  );

  const result = calculatePrice(
    catalogue["11917"],
    "private",
    guests(1, 1)
  );

  assert.equal(result.valid, true);
  assert.equal(result.total, 20);
});

test("Mini Egypt Park: one adult can add another adult", () => {
  assert.equal(
    adjust("11917", "private", guests(1), "adults", 1),
    true
  );
});

// Luxor group-dependent pricing

test("Luxor: valid family group can be built", () => {
  assert.equal(
    adjust("3072", "private", guests(1), "children", 1),
    true
  );
});

test("Luxor: infants count towards the pricing tier", () => {
  assert.equal(
    adjust("3072", "private", guests(2), "infants", 1),
    true
  );

  const result = calculatePrice(
    catalogue["3072"],
    "private",
    guests(2, 0, 1)
  );

  assert.equal(result.valid, true);
  assert.equal(result.adultPrice, 130);
  assert.equal(result.infantPrice, 0);
  assert.equal(result.total, 260);
});

test("Luxor: maximum children restriction enforced", () => {
  assert.equal(
    adjust(
      "3072",
      "private",
      guests(3, 2),
      "children",
      1
    ),
    false
  );
});

// Capacity

test("Dolphin: capacity includes children", () => {
  assert.equal(
    adjust("12718", "private", guests(2, 4), "adults", 1),
    false
  );
});

test("Orange Bay: capacity includes free infants", () => {
  assert.equal(
    adjust(
      "vh-000001",
      "private",
      guests(2, 2, 2),
      "adults",
      1
    ),
    false
  );
});

// Recovery

test("Invalid selection can be corrected by removing infants", () => {
  assert.equal(
    adjust("12718", "private", guests(2, 0, 1), "infants", -1),
    true
  );
});

test("Participant counts cannot become negative", () => {
  assert.equal(
    adjust("12718", "private", guests(2), "children", -1),
    false
  );
});

test("Disabled booking mode rejects adjustment", () => {
  assert.equal(
    adjust("12718", "shared", guests(2), "adults", 1),
    false
  );
});

test("Inquiry-only experience rejects adjustment", () => {
  assert.equal(
    adjust("11911", "private", guests(1), "adults", 1),
    false
  );
});

test("Invalid participant counts rejected", () => {
  assert.equal(
    adjust("12718", "private", guests(2, -1), "adults", 1),
    false
  );
});

test("Participant selection does not mutate configuration", () => {
  const config = catalogue["12718"];
  const before = JSON.stringify(config);
  const group = guests(2);

  canAdjustParticipant(
    config,
    "private",
    group,
    "children",
    1
  );

  assert.equal(JSON.stringify(config), before);
  assert.deepEqual(group, guests(2));
});

test("Live reservations remain disabled", () => {
  for (const config of Object.values(catalogue)) {
    assert.equal(config.bookingEnabled, false);
  }
});

test("Luxor: private pricing uses all guests", () => {
  assert.equal(
    catalogue["3072"].private.pricingBasis,
    "allGuests"
  );
});

for (const [adults, children, infants, expected] of [
  [1, 0, 0, 269],
  [2, 0, 0, 338],
  [3, 2, 0, 490],
  [4, 2, 0, 496],
  [5, 2, 0, 595],
  [6, 2, 0, 694],
  [2, 0, 1, 260],
  [5, 0, 1, 495]
]) {
  test(
    `Luxor: ${adults} adults, ${children} children, ${infants} infants`,
    () => {
      const result = calculatePrice(
        catalogue["3072"],
        "private",
        guests(adults, children, infants)
      );

      assert.equal(result.valid, true);
      assert.equal(result.total, expected);
    }
  );
}

for (const [adults, children] of [
  [3, 3],
  [4, 3],
  [5, 3]
]) {
  test(
    `Luxor: rejects ${adults} adults and ${children} children`,
    () => {
      const result = calculatePrice(
        catalogue["3072"],
        "private",
        guests(adults, children)
      );

      assert.equal(result.valid, false);
      assert.equal(
        result.error,
        "Maximum children exceeded"
      );
    }
  );
}
