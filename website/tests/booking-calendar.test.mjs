import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import {
  classifyCalendarDate,
  getCalendarBounds,
  shiftCalendarMonth,
  buildCalendarMonth
} from "../src/lib/booking-calendar.ts";

const config = JSON.parse(
  fs.readFileSync(
    new URL("../src/data/booking-config.json", import.meta.url),
    "utf8"
  )
);

const policies = JSON.parse(
  fs.readFileSync(
    new URL("../src/data/booking-policies.json", import.meta.url),
    "utf8"
  )
);

const now = new Date("2027-06-01T09:00:00Z");

function verify(id, mode, date, expected, departures) {
  test(`${id} | ${mode} | ${date} | ${expected}`, () => {
    const result = classifyCalendarDate(
      config[id],
      policies,
      mode,
      date,
      now
    );

    assert.equal(result.status, expected);
    assert.equal(result.selectable, expected !== "unavailable");
    assert.equal(result.date, date);

    if (departures !== undefined) {
      assert.deepEqual(result.departures, departures);
    }
  });
}

// Luxor private and shared schedules

verify("3072", "private", "2027-06-07", "scheduled", ["05:00"]);
verify("3072", "private", "2027-06-08", "scheduled", ["05:00"]);

verify("3072", "shared", "2027-06-07", "scheduled", ["05:00"]);
verify("3072", "shared", "2027-06-09", "scheduled", ["05:00"]);

for (const day of ["08", "10", "11", "12", "13"]) {
  verify("3072", "shared", `2027-06-${day}`, "unavailable", []);
}

// Departure filtering and booking deadlines

verify(
  "11464", "private", "2027-06-02", "scheduled",
  ["13:00", "15:00", "17:00", "19:00"]
);

verify(
  "11464", "private", "2027-06-01", "inquiry",
  ["13:00", "15:00", "17:00", "19:00"]
);

verify(
  "11464", "private", "2027-06-07", "scheduled",
  ["10:00", "13:00", "15:00", "17:00", "19:00"]
);

verify(
  "11535", "private", "2027-06-02", "scheduled",
  ["13:00", "15:00"]
);

verify("3072", "private", "2027-06-02", "unavailable", []);
verify("3072", "private", "2027-06-01", "unavailable", []);
verify("11636", "private", "2027-06-07", "scheduled", ["01:00"]);

// Abu Dabbab operating weekdays

for (const day of ["08", "09", "11", "12", "13"]) {
  verify("11683", "private", `2027-06-${day}`, "scheduled", ["05:00"]);
}

for (const day of ["07", "10"]) {
  verify("11683", "private", `2027-06-${day}`, "unavailable", []);
}

// Shared experiences

const sharedTours = {
  "11714": "08:00",
  "11728": "08:00",
  "11809": "09:00",
  "11821": "12:00"
};

for (const [id, departure] of Object.entries(sharedTours)) {
  verify(id, "shared", "2027-06-07", "scheduled", [departure]);
  verify(id, "shared", "2027-06-13", "scheduled", [departure]);
  verify(id, "private", "2027-06-07", "unavailable", []);
}

// Seasonal Quad Safari schedules

for (const id of ["11851", "11857"]) {
  verify(id, "shared", "2027-06-07", "inquiry", []);
  verify(id, "shared", "2027-06-13", "inquiry", []);
  verify(id, "shared", "2027-01-15", "unavailable", []);
  verify(id, "shared", "2027-12-15", "inquiry", []);
  verify(id, "private", "2027-06-07", "unavailable", []);
}

// Flexible and inquiry-only experiences

verify("11882", "shared", "2027-06-07", "inquiry", []);
verify("11917", "private", "2027-06-07", "inquiry", []);

verify(
  "12718", "private", "2027-06-07", "scheduled",
  ["08:00", "13:00"]
);

verify("11911", "private", "2027-06-07", "inquiry", []);

// Booking window restrictions

verify("3072", "private", "2027-05-31", "unavailable", []);
verify("3072", "private", "2028-05-31", "scheduled", ["05:00"]);
verify("3072", "private", "2028-06-01", "unavailable", []);
verify("3072", "private", "2027-02-30", "unavailable", []);

// Calendar boundaries

test("Calendar booking window", () => {
  assert.deepEqual(getCalendarBounds(policies, now), {
    minimumDate: "2027-06-01",
    maximumDate: "2028-05-31",
    minimumMonth: "2027-06",
    maximumMonth: "2028-05"
  });
});

test("Calendar boundaries use Egyptian local date", () => {
  const bounds = getCalendarBounds(
    policies,
    new Date("2027-07-15T21:30:00Z")
  );

  assert.equal(bounds.minimumDate, "2027-07-16");
});

// Month navigation

test("Navigate to next month", () => {
  assert.equal(shiftCalendarMonth("2027-06", 1), "2027-07");
});

test("Navigate to previous month", () => {
  assert.equal(shiftCalendarMonth("2027-06", -1), "2027-05");
});

test("Navigate across December", () => {
  assert.equal(shiftCalendarMonth("2027-12", 1), "2028-01");
});

test("Navigate across January", () => {
  assert.equal(shiftCalendarMonth("2028-01", -1), "2027-12");
});

test("Reject invalid month", () => {
  assert.throws(() => shiftCalendarMonth("2027-13", 1));
});

test("Reject fractional month offset", () => {
  assert.throws(() => shiftCalendarMonth("2027-06", 1.5));
});

// Monthly calendar generation

function month(mode, value) {
  return buildCalendarMonth(
    config["3072"],
    policies,
    mode,
    value,
    now
  );
}

test("June 2027 calendar layout", () => {
  const result = month("private", "2027-06");

  assert.equal(result.numberOfDays, 30);
  assert.equal(result.leadingDays, 1);
  assert.equal(result.days.length, 30);
  assert.equal(result.days[0].date, "2027-06-01");
  assert.equal(result.days[29].date, "2027-06-30");
});

test("February 2028 leap year", () => {
  const result = month("private", "2028-02");

  assert.equal(result.numberOfDays, 29);
  assert.equal(result.days[28].date, "2028-02-29");
});

test("July contains 31 days", () => {
  assert.equal(month("private", "2027-07").numberOfDays, 31);
});

test("First booking month navigation", () => {
  const result = month("private", "2027-06");

  assert.equal(result.canGoPrevious, false);
  assert.equal(result.canGoNext, true);
});

test("Intermediate month navigation", () => {
  const result = month("private", "2027-12");

  assert.equal(result.canGoPrevious, true);
  assert.equal(result.canGoNext, true);
});

test("Last booking month navigation", () => {
  const result = month("private", "2028-05");

  assert.equal(result.canGoPrevious, true);
  assert.equal(result.canGoNext, false);
});

test("Shared Luxor calendar selectable dates", () => {
  const result = month("shared", "2027-06");

  const selectable = result.days
    .filter(day => day.selectable)
    .map(day => day.day);

  assert.deepEqual(
    selectable,
    [7, 9, 14, 16, 21, 23, 28, 30]
  );
});

test("Private Luxor calendar selectable dates", () => {
  const result = month("private", "2027-06");

  assert.equal(
    result.days.filter(day => day.selectable).length,
    28
  );
});

test("Calendar rejects invalid month", () => {
  assert.throws(() => month("private", "2027-00"));
});

test("Calendar generation for all 16 experiences", () => {
  assert.equal(Object.keys(config).length, 16);

  for (const tour of Object.values(config)) {
    const mode = tour.private.enabled ? "private" : "shared";

    const result = buildCalendarMonth(
      tour,
      policies,
      mode,
      "2027-06",
      now
    );

    assert.equal(result.days.length, 30);

    for (const day of result.days) {
      assert.ok(
        ["scheduled", "inquiry", "unavailable"].includes(day.status)
      );

      assert.equal(
        day.selectable,
        day.status !== "unavailable"
      );
    }
  }
});

test("Live reservations remain disabled", () => {
  assert.equal(policies.liveReservationsEnabled, false);

  for (const tour of Object.values(config)) {
    assert.equal(tour.bookingEnabled, false);
  }
});


// NATIVE PRIVATE ORANGE BAY SPEEDBOAT

for (const day of [
  "07", "08", "09", "10", "11", "12", "13"
]) {
  verify(
    "vh-000001",
    "private",
    `2027-06-${day}`,
    "scheduled",
    ["08:00"]
  );
}

verify(
  "vh-000001", "shared",
  "2027-06-07", "unavailable", []
);

verify(
  "vh-000001", "private",
  "2027-06-01", "unavailable", []
);

verify(
  "vh-000001", "private",
  "2027-06-02", "unavailable", []
);

test("Private Orange Bay monthly calendar", () => {
  const result = buildCalendarMonth(
    config["vh-000001"],
    policies,
    "private",
    "2027-06",
    now
  );

  assert.equal(result.days.length, 30);

  const selectable = result.days
    .filter(day => day.selectable);

  assert.equal(selectable.length, 28);

  for (const day of selectable) {
    assert.equal(day.status, "scheduled");
    assert.deepEqual(day.departures, ["08:00"]);
  }
});
