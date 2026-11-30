import {
  checkAvailability,
  getSchedule,
  getLocalDate,
  addCalendarDays
} from "./booking-availability.ts";

import type {
  AvailabilityConfig,
  BookingPolicies,
  BookingMode
} from "./booking-availability.ts";

export type CalendarStatus =
  | "scheduled"
  | "inquiry"
  | "unavailable";

export interface CalendarDay {
  date: string;
  day: number;
  status: CalendarStatus;
  selectable: boolean;
  departures: string[];
}

export function classifyCalendarDate(
  config: AvailabilityConfig,
  policies: BookingPolicies,
  mode: BookingMode,
  date: string,
  now = new Date()
): CalendarDay {

  const schedule = getSchedule(config, mode);

  const departures = [
    ...(schedule?.departureTimes ?? []),
    ...(schedule?.departurePeriods ?? [])
  ];

  const candidates = departures.length
    ? departures
    : [undefined];

  const results = candidates.map(departure => ({
    departure,
    result: checkAvailability(
      config,
      policies,
      mode,
      date,
      departure,
      now
    )
  }));

  const scheduled = results.filter(
    item => item.result.status === "scheduled"
  );

  const inquiries = results.filter(
    item =>
      item.result.status === "inquiry" ||
      item.result.status === "inquiry_only"
  );

  const status: CalendarStatus =
    scheduled.length > 0
      ? "scheduled"
      : inquiries.length > 0
        ? "inquiry"
        : "unavailable";

  const validDepartures = [
    ...scheduled,
    ...inquiries
  ]
    .map(item => item.departure)
    .filter(
      (value): value is string =>
        typeof value === "string"
    );

  return {
    date,
    day: Number(date.slice(-2)),
    status,
    selectable: status !== "unavailable",
    departures: validDepartures
  };
}

export function getCalendarBounds(
  policies: BookingPolicies,
  now = new Date()
) {
  const minimumDate = getLocalDate(
    now,
    policies.timezone
  );

  const maximumDate = addCalendarDays(
    minimumDate,
    policies.maximumAdvanceBookingDays
  );

  return {
    minimumDate,
    maximumDate,
    minimumMonth: minimumDate.slice(0, 7),
    maximumMonth: maximumDate.slice(0, 7)
  };
}

export function shiftCalendarMonth(
  month: string,
  offset: number
): string {

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new Error("Invalid calendar month");
  }

  if (!Number.isInteger(offset)) {
    throw new Error("Invalid month offset");
  }

  const date = new Date(`${month}-01T12:00:00Z`);

  date.setUTCMonth(
    date.getUTCMonth() + offset
  );

  return date.toISOString().slice(0, 7);
}

export function buildCalendarMonth(
  config: AvailabilityConfig,
  policies: BookingPolicies,
  mode: BookingMode,
  month: string,
  now = new Date()
) {

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new Error("Invalid calendar month");
  }

  const firstDay = new Date(
    `${month}-01T12:00:00Z`
  );

  const leadingDays =
    (firstDay.getUTCDay() + 6) % 7;

  const lastDay = new Date(firstDay);

  lastDay.setUTCMonth(
    lastDay.getUTCMonth() + 1
  );

  lastDay.setUTCDate(0);

  const numberOfDays = lastDay.getUTCDate();

  const days: CalendarDay[] = [];

  for (let day = 1; day <= numberOfDays; day++) {

    const date =
      `${month}-${String(day).padStart(2, "0")}`;

    days.push(
      classifyCalendarDate(
        config,
        policies,
        mode,
        date,
        now
      )
    );
  }

  const bounds = getCalendarBounds(
    policies,
    now
  );

  return {
    month,
    leadingDays,
    numberOfDays,
    days,
    canGoPrevious: month > bounds.minimumMonth,
    canGoNext: month < bounds.maximumMonth,
    ...bounds
  };
}
