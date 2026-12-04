import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  calculateAgeExtras
} from "../src/lib/booking-age-extras.ts";

const catalogue = JSON.parse(
  readFileSync(
    "src/data/age-pricing-config.json",
    "utf8"
  )
);

const ageCatalogue = JSON.parse(
  readFileSync(
    "src/data/participant-age-config.json",
    "utf8"
  )
);

const config =
  catalogue.experiences["11917"];

const policy =
  ageCatalogue.experiences["11917"].policy;

const ticketId =
  "mini-egypt-park-admission";

const tickets = [
  { id: ticketId }
];

function quote(
  ages,
  selections = tickets,
  options = { preview: true },
  overrides = {}
) {

  const participants = {
    adults: ages.filter(age => age >= 18).length,
    children: ages.filter(
      age => age >= 1 && age < 18
    ).length,
    infants: ages.filter(age => age < 1).length
  };

  return calculateAgeExtras(
    overrides.config ?? config,
    policy,
    overrides.mode ?? "private",
    overrides.participants ?? participants,
    ages,
    selections,
    options
  );
}

const cases = [
  [[30,35],60],
  [[30,1],30],
  [[30,5],30],
  [[30,6],45],
  [[30,11],45],
  [[30,12],60],
  [[30,17],60],
  [[30,18],60],
  [[30,35,4,8],75],
  [[30,35,6,11],90],
  [Array(16).fill(30),480],
  [[30,...Array(15).fill(3)],30]
];

for (const [ages, expected] of cases) {

  test(`Optional admission ${ages.join(",")} = EUR ${expected}`, () => {

    const result = quote(ages);

    assert.equal(result.valid, true);
    assert.equal(result.total, expected);
    assert.equal(result.lines.length, 1);

    assert.equal(
      result.lines[0].quantity,
      ages.length
    );

    assert.equal(result.canReserve, false);
    assert.equal(result.canPay, false);
    assert.equal(result.serverValidationRequired, true);
  });
}

test("Transportation only has zero admission cost", () => {

  const result = quote([30,8], []);

  assert.equal(result.valid, true);
  assert.equal(result.total, 0);
  assert.deepEqual(result.lines, []);
});

test("Minimum age enforced without admission", () => {

  assert.equal(
    quote([30,0], []).valid,
    false
  );
});

test("Adult supervision enforced without admission", () => {

  assert.equal(
    quote([12,17], []).valid,
    false
  );
});

test("Minimum group size enforced without admission", () => {

  assert.equal(
    quote([30], []).valid,
    false
  );
});

test("Maximum group size enforced", () => {

  assert.equal(
    quote(Array(17).fill(30)).valid,
    false
  );
});

test("Duplicate admission selection rejected", () => {

  const result = quote(
    [30,8],
    [{ id: ticketId }, { id: ticketId }]
  );

  assert.equal(result.valid, false);
  assert.equal(result.total, null);
});

test("Unknown extra rejected", () => {

  assert.equal(
    quote([30,8], [{ id: "unknown" }]).valid,
    false
  );
});

for (const quantity of [0,1,2,16,-1,1.5,null]) {

  test(`Manual ticket quantity ${quantity} rejected`, () => {

    assert.equal(
      quote(
        [30,8],
        [{ id: ticketId, quantity }]
      ).valid,
      false
    );
  });
}

test("Participant age category mismatch rejected", () => {

  const result = quote(
    [30,17],
    tickets,
    { preview: true },
    {
      participants: {
        adults: 2,
        children: 0,
        infants: 0
      }
    }
  );

  assert.equal(result.valid, false);
});

test("Unsupported shared booking rejected", () => {

  assert.equal(
    quote(
      [30,8],
      tickets,
      { preview: true },
      { mode: "shared" }
    ).valid,
    false
  );
});

test("Production calculation remains disabled", () => {

  assert.equal(
    quote([30,8], tickets, {}).valid,
    false
  );
});

test("Disabled individual item rejected outside preview", () => {

  const modified = structuredClone(config);

  modified.enabled = true;

  assert.equal(
    quote(
      [30,8],
      tickets,
      {},
      { config: modified }
    ).valid,
    false
  );
});

test("Unconfirmed extra rejected even in preview", () => {

  const modified = structuredClone(config);

  modified.items[0].confirmed = false;

  assert.equal(
    quote(
      [30,8],
      tickets,
      { preview: true },
      { config: modified }
    ).valid,
    false
  );
});

test("Duplicate catalogue IDs rejected", () => {

  const modified = structuredClone(config);

  modified.items.push(
    structuredClone(modified.items[0])
  );

  assert.equal(
    quote(
      [30,8],
      tickets,
      { preview: true },
      { config: modified }
    ).valid,
    false
  );
});

test("Free admission preserves ticket quantity", () => {

  const result = quote([30,3,5]);

  const line = result.lines[0].breakdown.find(
    entry => entry.id === "young-child"
  );

  assert.equal(line.quantity, 2);
  assert.equal(line.subtotal, 0);
});

test("Production catalogue remains inactive", () => {

  assert.equal(catalogue.enabled, false);
  assert.equal(config.enabled, false);
  assert.equal(config.items[0].enabled, false);
  assert.equal(ageCatalogue.enabled, false);
});
