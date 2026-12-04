import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import {
  checkAvailability,
  getLocalDate,
  getWeekday,
  getSchedule,
  addCalendarDays,
  localDepartureToUtc
} from "../src/lib/booking-availability.ts";

const config = JSON.parse(
  fs.readFileSync(
    new URL(
      "../src/data/booking-config.json",
      import.meta.url
    ),
    "utf8"
  )
);

const policies = JSON.parse(
  fs.readFileSync(
    new URL(
      "../src/data/booking-policies.json",
      import.meta.url
    ),
    "utf8"
  )
);

const now = new Date("2027-06-01T09:00:00Z");

function verify(
  id,
  mode,
  date,
  departure,
  expected,
  reference = now
) {
  test(
    `${id} | ${mode} | ${date} | ${departure ?? "-"} | ${expected}`,
    () => {
      const result = checkAvailability(
        config[id],
        policies,
        mode,
        date,
        departure,
        reference
      );

      assert.equal(result.status, expected);
      assert.equal(result.canReserve, false);
      assert.equal(result.inventoryConfirmed, false);
      assert.equal(result.timezone, "Africa/Cairo");
    }
  );
}

// Luxor private and shared schedules
verify("3072", "private", "2027-06-07", "05:00", "scheduled");
verify("3072", "private", "2027-06-08", "05:00", "scheduled");
verify("3072", "shared", "2027-06-07", "05:00", "scheduled");
verify("3072", "shared", "2027-06-09", "05:00", "scheduled");
verify("3072", "shared", "2027-06-08", "05:00", "closed");
verify("3072", "shared", "2027-06-10", "05:00", "closed");
verify("3072", "shared", "2027-06-11", "05:00", "closed");
verify("3072", "shared", "2027-06-12", "05:00", "closed");
verify("3072", "shared", "2027-06-13", "05:00", "closed");

// Hurghada City Tour
for (const time of [
  "10:00", "13:00", "15:00", "17:00", "19:00"
]) {
  verify("11464", "private", "2027-06-07", time, "scheduled");
}

verify("11464", "private", "2027-06-07", "11:00", "invalid_departure");
verify("11464", "private", "2027-06-07", undefined, "select_departure");
verify("11464", "shared", "2027-06-07", "10:00", "mode_unavailable");

// El Gouna City Tour
for (const time of ["10:00", "13:00", "15:00"]) {
  verify("11535", "private", "2027-06-07", time, "scheduled");
}

verify("11535", "private", "2027-06-07", "19:00", "invalid_departure");

// Cairo
verify("11636", "private", "2027-06-07", "01:00", "scheduled");
verify("11636", "private", "2027-06-07", "05:00", "invalid_departure");

// Abu Dabbab
for (const day of ["08", "09", "11", "12", "13"]) {
  verify("11683", "private", `2027-06-${day}`, "05:00", "scheduled");
}

for (const day of ["07", "10"]) {
  verify("11683", "private", `2027-06-${day}`, "05:00", "closed");
}

// Shared experiences
const sharedTours = {
  "11714": "08:00",
  "11728": "08:00",
  "11809": "09:00",
  "11821": "12:00"
};

for (const [id, time] of Object.entries(sharedTours)) {
  verify(id, "shared", "2027-06-07", time, "scheduled");
  verify(id, "shared", "2027-06-13", time, "scheduled");
  verify(id, "private", "2027-06-07", time, "mode_unavailable");
}

// Experiences with flexible departure times
verify("11882", "shared", "2027-06-07", undefined, "inquiry");
verify("11917", "private", "2027-06-07", undefined, "inquiry");

verify("12718", "private", "2027-06-07", "08:00", "scheduled");
verify("12718", "private", "2027-06-07", "13:00", "scheduled");
verify("12718", "private", "2027-06-13", "08:00", "scheduled");
verify("12718", "private", "2027-06-07", "09:00", "invalid_departure");
verify("12718", "private", "2027-06-07", "morning", "invalid_departure");
verify("12718", "private", "2027-06-07", "afternoon", "invalid_departure");
verify("12718", "private", "2027-06-07", "10:00", "invalid_departure");
verify("12718", "private", "2027-06-07", undefined, "select_departure");

// Floating Resort
verify("11911", "private", "2027-06-07", undefined, "inquiry_only");
verify("11911", "shared", "2027-06-07", undefined, "inquiry_only");

// Invalid and past dates
for (const date of [
  "",
  "2027-02-30",
  "2027-13-01",
  "2027-06-31",
  "07/06/2027",
  "2027-6-7"
]) {
  verify("3072", "private", date, "05:00", "invalid_date");
}

verify("3072", "private", "2027-05-31", "05:00", "past_date");

// Booking horizon: 365 calendar days
verify("3072", "private", "2028-05-31", "05:00", "scheduled");
verify("3072", "private", "2028-06-01", "05:00", "too_far");

// Same-day booking policy
verify("11464", "private", "2027-06-01", "15:00", "inquiry");
verify("11464", "private", "2027-06-01", "10:00", "deadline_passed");

// 24-hour booking deadline
verify("11464", "private", "2027-06-02", "10:00", "deadline_passed");
verify("11464", "private", "2027-06-02", "13:00", "scheduled");
verify("11464", "private", "2027-06-02", "15:00", "scheduled");

// Exact 24-hour boundary
verify(
  "11464", "private", "2027-06-02", "13:00",
  "scheduled",
  new Date("2027-06-01T10:00:00Z")
);

verify(
  "11464", "private", "2027-06-02", "13:00",
  "deadline_passed",
  new Date("2027-06-01T10:00:01Z")
);

// Egyptian timezone
test("Cairo winter departure conversion", () => {
  assert.equal(
    localDepartureToUtc("2027-01-15", "05:00").toISOString(),
    "2027-01-15T03:00:00.000Z"
  );
});

test("Cairo summer departure conversion", () => {
  assert.equal(
    localDepartureToUtc("2027-07-15", "05:00").toISOString(),
    "2027-07-15T02:00:00.000Z"
  );
});

test("Cairo summer date crosses UTC midnight", () => {
  assert.equal(
    getLocalDate(new Date("2027-07-15T21:30:00Z")),
    "2027-07-16"
  );
});

test("Cairo winter date crosses UTC midnight", () => {
  assert.equal(
    getLocalDate(new Date("2027-01-15T22:30:00Z")),
    "2027-01-16"
  );
});

test("Invalid local departure times rejected", () => {
  assert.equal(localDepartureToUtc("2027-06-07", "25:00"), null);
  assert.equal(localDepartureToUtc("2027-06-07", "12:60"), null);
  assert.equal(localDepartureToUtc("2027-02-30", "05:00"), null);
});

test("Calendar weekday calculation", () => {
  assert.equal(getWeekday("2027-06-07"), "MO");
  assert.equal(getWeekday("2027-06-09"), "WE");
  assert.equal(getWeekday("2027-06-13"), "SU");
  assert.equal(getWeekday("2027-02-30"), null);
});

test("Calendar arithmetic handles leap years", () => {
  assert.equal(addCalendarDays("2028-02-28", 1), "2028-02-29");
  assert.equal(addCalendarDays("2028-02-29", 1), "2028-03-01");
  assert.equal(addCalendarDays("2027-12-31", 1), "2028-01-01");
});

test("Luxor mode-specific schedules", () => {
  assert.equal(getSchedule(config["3072"], "private").operatingDays.length, 7);

  assert.deepEqual(
    getSchedule(config["3072"], "shared").operatingDays,
    ["MO", "WE"]
  );
});

test("Central booking policies match confirmed rules", () => {
  assert.equal(policies.timezone, "Africa/Cairo");
  assert.equal(policies.minimumAdvanceBookingHours, 24);
  assert.equal(policies.maximumAdvanceBookingDays, 365);
  assert.equal(policies.sameDayBookingPolicy, "inquiry");
  assert.equal(policies.liveReservationsEnabled, false);
});

test("Live reservations disabled for every experience", () => {
  assert.equal(Object.keys(config).length, 16);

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
    "08:00",
    "scheduled"
  );
}

verify(
  "vh-000001", "private",
  "2027-06-07", "10:00",
  "invalid_departure"
);

verify(
  "vh-000001", "private",
  "2027-06-07", undefined,
  "select_departure"
);

verify(
  "vh-000001", "shared",
  "2027-06-07", "08:00",
  "mode_unavailable"
);

verify(
  "vh-000001", "private",
  "2027-06-02", "08:00",
  "deadline_passed"
);

verify(
  "vh-000001", "private",
  "2027-06-01", "08:00",
  "deadline_passed"
);

verify(
  "vh-000001", "private",
  "2027-06-01", "08:00",
  "inquiry",
  new Date("2027-06-01T04:00:00Z")
);

test("Private Orange Bay daily departure configuration", () => {
  const schedule = getSchedule(
    config["vh-000001"],
    "private"
  );

  assert.deepEqual(
    schedule.operatingDays,
    ["MO", "TU", "WE", "TH", "FR", "SA", "SU"]
  );

  assert.deepEqual(
    schedule.departureTimes,
    ["08:00"]
  );

  assert.deepEqual(
    schedule.departurePeriods,
    []
  );

  assert.equal(schedule.timezone, "Africa/Cairo");
});


 // Seasonal Quad Safari availability

for (const [id, referenceTime] of [
  ["11851", "05:00"],
  ["11857", "15:00"]
]) {

  verify(id, "shared", "2027-06-07", undefined, "inquiry");

  verify(id, "shared", "2027-06-13", undefined, "inquiry");

  verify(id, "shared", "2027-12-15", undefined, "inquiry");

  verify(id, "shared", "2027-06-07", referenceTime, "invalid_departure");

  verify(id, "shared", "2027-06-07", "12:00", "invalid_departure");

  verify(id, "private", "2027-06-07", undefined, "mode_unavailable");

  verify(id, "shared", "2027-05-31", undefined, "past_date");

  verify(id, "shared", "2028-06-01", undefined, "too_far");

  test(`${id} seasonal departure options remain empty`, () => {
    const schedule = getSchedule(config[id], "shared");

    assert.deepEqual(schedule.departureTimes, []);
    assert.deepEqual(schedule.departurePeriods, []);
    assert.equal(schedule.operatingDays.length, 7);
  });
}
