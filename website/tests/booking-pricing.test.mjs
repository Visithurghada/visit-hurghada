import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import { calculatePrice } from "../src/lib/booking-pricing.ts";

const config = JSON.parse(
  fs.readFileSync(
    new URL("../src/data/booking-config.json", import.meta.url),
    "utf8"
  )
);

function verify(id, mode, cases) {
  for (const [adults, children, infants, expected] of cases) {
    test(
      `${id} | ${mode} | A:${adults} C:${children} I:${infants} = ${expected}`,
      () => {
        const result = calculatePrice(
          config[id],
          mode,
          { adults, children, infants }
        );

        if (expected === "invalid") {
          assert.equal(result.valid, false);
          assert.equal(typeof result.error, "string");
        } else {
          assert.equal(result.valid, true);
          assert.equal(result.total, expected);
          assert.equal(result.currency, "EUR");
          assert.equal(result.bookingEnabled, false);
          assert.equal(result.mode, mode);
          assert.equal(
            result.totalGuests,
            adults + children + infants
          );
        }
      }
    );
  }
}

// LUXOR PRIVATE

verify("3072", "private", [
  [1,0,0,269],
  [2,0,0,338],
  [3,0,0,390],
  [4,0,0,520],
  [5,0,0,650],
  [6,0,0,594],
  [7,0,0,693],
  [8,0,0,792],
  [1,1,0,"invalid"],
  [1,0,1,"invalid"],
  [2,1,0,338],
  [2,2,0,338],
  [2,0,1,"invalid"],
  [3,1,0,440],
  [3,0,1,390],
  [4,2,0,620],
  [6,2,0,694],
  [9,0,0,"invalid"],
  [8,1,0,"invalid"],
  [0,2,0,"invalid"]
]);

// LUXOR SHARED

verify("3072", "shared", [
  [1,0,0,99],
  [2,0,0,198],
  [2,1,0,258],
  [2,2,0,318],
  [2,0,1,198],
  [4,4,0,636],
  [8,0,0,792],
  [9,0,0,"invalid"],
  [8,0,1,"invalid"],
  [0,2,0,"invalid"]
]);

// HURGHADA AND EL GOUNA CITY TOURS

for (const id of ["11464", "11535"]) {
  verify(id, "private", [
    [1,0,0,80],
    [2,0,0,80],
    [3,0,0,90],
    [4,0,0,120],
    [5,0,0,100],
    [8,0,0,160],
    [16,0,0,320],
    [1,1,0,60],
    [2,1,0,80],
    [2,2,0,100],
    [2,3,0,100],
    [1,0,1,80],
    [8,8,0,320],
    [1,15,0,320],
    [17,0,0,"invalid"],
    [16,0,1,"invalid"],
    [0,2,0,"invalid"]
  ]);

  verify(id, "shared", [
    [2,0,0,"invalid"]
  ]);
}

// CAIRO PRIVATE TOUR

verify("11636", "private", [
  [1,0,0,269],
  [2,0,0,318],
  [3,0,0,330],
  [4,0,0,440],
  [5,0,0,550],
  [6,0,0,594],
  [7,0,0,693],
  [8,0,0,792],
  [1,1,0,209],
  [2,1,0,270],
  [2,2,0,320],
  [4,2,0,496],
  [1,0,1,269],
  [9,0,0,"invalid"],
  [8,0,1,"invalid"],
  [0,2,0,"invalid"]
]);

verify("11636", "shared", [
  [2,0,0,"invalid"]
]);

// ABU DABBAB PRIVATE TOUR

verify("11683", "private", [
  [1,0,0,169],
  [2,0,0,158],
  [3,0,0,201],
  [4,0,0,268],
  [5,0,0,295],
  [6,0,0,354],
  [7,0,0,385],
  [8,0,0,440],
  [1,1,0,103],
  [2,1,0,158],
  [2,2,0,182],
  [4,2,0,284],
  [1,0,1,169],
  [9,0,0,"invalid"],
  [8,0,1,"invalid"],
  [0,2,0,"invalid"]
]);

verify("11683", "shared", [
  [2,0,0,"invalid"]
]);

// ORANGE ISLAND

verify("11714", "shared", [
  [1,0,0,30],
  [2,0,0,60],
  [2,1,0,90],
  [2,2,0,120],
  [2,0,1,60],
  [8,8,0,480],
  [16,0,0,480],
  [17,0,0,"invalid"],
  [16,0,1,"invalid"],
  [0,2,0,"invalid"]
]);

// PARADISE ISLAND

verify("11728", "shared", [
  [1,0,0,49],
  [2,0,0,98],
  [2,1,0,122],
  [2,2,0,146],
  [2,0,1,98],
  [8,8,0,584],
  [16,0,0,784],
  [17,0,0,"invalid"],
  [16,0,1,"invalid"],
  [0,2,0,"invalid"]
]);

// PARASAILING

verify("11809", "shared", [
  [1,0,0,49],
  [2,0,0,98],
  [2,1,0,147],
  [2,2,0,196],
  [8,8,0,784],
  [16,0,0,784],
  [17,0,0,"invalid"],
  [1,0,1,"invalid"],
  [0,2,0,"invalid"]
]);

// MEGA SAFARI

verify("11821", "shared", [
  [1,0,0,29],
  [2,0,0,58],
  [2,1,0,83],
  [2,2,0,108],
  [8,8,0,432],
  [16,0,0,464],
  [17,0,0,"invalid"],
  [1,0,1,"invalid"],
  [0,2,0,"invalid"]
]);

// SUNRISE AND SUNSET MOTO SAFARI

for (const id of ["11851", "11857"]) {
  verify(id, "shared", [
    [1,0,0,29],
    [2,0,0,58],
    [1,1,0,48],
    [2,1,0,77],
    [2,2,0,96],
    [8,8,0,384],
    [16,0,0,464],
    [17,0,0,"invalid"],
    [16,1,0,"invalid"],
    [1,0,1,"invalid"],
    [0,2,0,"invalid"]
  ]);
}

// HORSE RIDING

verify("11882", "shared", [
  [1,0,0,49],
  [2,0,0,98],
  [4,0,0,196],
  [8,0,0,392],
  [16,0,0,784],
  [17,0,0,"invalid"],
  [1,1,0,"invalid"],
  [1,0,1,"invalid"],
  [0,1,0,"invalid"]
]);

// SHARED-ONLY EXPERIENCES

for (const id of [
  "11714", "11728", "11809", "11821",
  "11851", "11857", "11882"
]) {
  verify(id, "private", [
    [2,0,0,"invalid"]
  ]);
}

// MINI EGYPT PARK

verify("11917", "private", [
  [1,0,0,40],
  [2,0,0,80],
  [1,1,0,80],
  [2,2,0,160],
  [8,8,0,640],
  [16,0,0,640],
  [1,15,0,640],
  [17,0,0,"invalid"],
  [16,1,0,"invalid"],
  [1,0,1,"invalid"],
  [0,2,0,"invalid"]
]);

verify("11917", "shared", [
  [2,0,0,"invalid"]
]);

// PRIVATE DOLPHIN SPEEDBOAT

verify("12718", "private", [
  [2,0,0,120],
  [3,0,0,180],
  [4,0,0,240],
  [5,0,0,300],
  [6,0,0,360],
  [2,1,0,180],
  [2,2,0,240],
  [2,4,0,360],
  [2,0,1,120],
  [2,2,2,240],
  [2,0,4,120],
  [1,0,0,"invalid"],
  [1,1,0,"invalid"],
  [1,4,1,"invalid"],
  [0,2,0,"invalid"],
  [7,0,0,"invalid"],
  [6,0,1,"invalid"],
  [2,4,1,"invalid"]
]);

verify("12718", "shared", [
  [2,0,0,"invalid"]
]);

// FLOATING RESORT

verify("11911", "private", [
  [1,0,0,"invalid"],
  [2,0,0,"invalid"],
  [4,0,0,"invalid"]
]);

verify("11911", "shared", [
  [2,0,0,"invalid"]
]);

// INVALID PARTICIPANT INPUTS

for (const [id, mode] of [
  ["3072", "private"],
  ["11714", "shared"],
  ["12718", "private"]
]) {
  verify(id, mode, [
    [0,0,0,"invalid"],
    [-1,0,0,"invalid"],
    [2,-1,0,"invalid"],
    [2,0,-1,"invalid"],
    [1.5,0,0,"invalid"],
    [2,0.5,0,"invalid"],
    [2,0,0.5,"invalid"],
    [NaN,0,0,"invalid"],
    [Infinity,0,0,"invalid"],
    ["2",0,0,"invalid"]
  ]);
}

// PLATFORM CONFIGURATION

test("All 15 expected tour IDs exist", () => {
  assert.deepEqual(
    Object.keys(config).sort(),
    [
      "3072", "11464", "11535", "11636",
      "11683", "11714", "11728", "11809",
      "11821", "11851", "11857", "11882",
      "11911", "11917", "12718"
    ].sort()
  );
});

test("All base currencies are EUR", () => {
  for (const tour of Object.values(config)) {
    assert.equal(tour.currency, "EUR");
  }
});

test("Live reservations remain disabled", () => {
  for (const tour of Object.values(config)) {
    assert.equal(tour.bookingEnabled, false);
  }
});

test("14 experiences support automatic pricing", () => {
  assert.equal(
    Object.values(config).filter(
      t => t.private.enabled || t.shared.enabled
    ).length,
    14
  );
});

test("Floating Resort is inquiry only", () => {
  assert.equal(config["11911"].inquiryOnly, true);
  assert.equal(config["11911"].private.enabled, false);
  assert.equal(config["11911"].shared.enabled, false);
});

test("Dolphin Speedboat configuration", () => {
  const tour = config["12718"];

  assert.equal(tour.durationMinutes, 240);
  assert.equal(tour.private.maximumGuests, 6);
  assert.equal(tour.participantRules.minimumAdults, 2);

  assert.deepEqual(
    tour.availability.departurePeriods,
    ["morning", "afternoon"]
  );

  assert.deepEqual(tour.availability.departureTimes, []);
  assert.deepEqual(tour.availability.operatingDays, ["MO", "TU", "WE", "TH", "FR", "SA", "SU"]);
});

test("Cairo departure configuration", () => {
  assert.deepEqual(
    config["11636"].availability.departureTimes,
    ["01:00"]
  );

  assert.equal(
    config["11636"].availability.operatingDays.length,
    7
  );
});

test("Abu Dabbab operating schedule", () => {
  assert.deepEqual(
    config["11683"].availability.operatingDays,
    ["TU", "WE", "FR", "SA", "SU"]
  );

  assert.deepEqual(
    config["11683"].availability.departureTimes,
    ["05:00"]
  );
});

test("Moto Safari passenger restrictions", () => {
  for (const id of ["11851", "11857"]) {
    assert.equal(
      config[id].participantRules.childParticipation,
      "passengerOnly"
    );

    assert.equal(
      config[id].participantRules.infantsAllowed,
      false
    );
  }
});

test("Horse Riding unconfirmed safety limits", () => {
  const rules = config["11882"].participantRules;

  assert.equal(rules.minimumRidingAge, null);
  assert.equal(rules.maximumRiderWeightKg, null);
  assert.equal(rules.childrenAllowed, false);
  assert.equal(rules.infantsAllowed, false);
});

test("Mini Egypt Park confirmed inclusions", () => {
  assert.deepEqual(
    config["11917"].confirmedInclusions,
    [
      "Hotel pickup and drop-off",
      "Air-conditioned transportation"
    ]
  );
});

test("Unconfirmed departure times remain unset", () => {
  for (const id of ["11882", "11911", "11917", "12718"]) {
    assert.deepEqual(
      config[id].availability.departureTimes,
      []
    );
  }
});

test("Luxor shared operating weekdays preserved", () => {
  assert.deepEqual(
    config["3072"].shared.availableWeekdays,
    [1, 3]
  );
});

test("Configured prices are finite and non-negative", () => {
  for (const tour of Object.values(config)) {
    const rates = [
      tour.shared,
      ...tour.private.pricingTiers
    ];

    for (const rate of rates) {
      for (const key of [
        "adultPrice",
        "childPrice",
        "infantPrice"
      ]) {
        const value = rate[key];

        assert.ok(
          value === null ||
          (Number.isFinite(value) && value >= 0)
        );
      }
    }
  }
});

test("Private pricing tiers do not overlap", () => {
  for (const tour of Object.values(config)) {
    const tiers = [...tour.private.pricingTiers].sort(
      (a, b) => a.minAdults - b.minAdults
    );

    for (let n = 0; n < tiers.length; n++) {
      assert.ok(tiers[n].minAdults <= tiers[n].maxAdults);

      if (n > 0) {
        assert.ok(
          tiers[n - 1].maxAdults < tiers[n].minAdults
        );
      }
    }
  }
});
