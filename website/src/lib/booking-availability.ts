export type BookingMode = "private" | "shared";

export type Weekday =
  | "MO" | "TU" | "WE" | "TH"
  | "FR" | "SA" | "SU";

export interface Schedule {
  timezone: string;
  operatingDays: Weekday[];
  departureTimes: string[];
  departurePeriods?: string[];
}

export interface AvailabilityConfig {
  bookingEnabled: boolean;
  inquiryOnly?: boolean;
  bookingModule?: string;
  private: { enabled: boolean };
  shared: { enabled: boolean };
  availability?: Schedule & {
    private?: Schedule;
    shared?: Schedule;
  };
}

export interface BookingPolicies {
  timezone: string;
  minimumAdvanceBookingHours: number;
  maximumAdvanceBookingDays: number;
  sameDayBookingPolicy: "inquiry" | "blocked";
  unconfirmedSchedulePolicy: "inquiry";
  liveReservationsEnabled: boolean;
}

export type AvailabilityStatus =
  | "scheduled"
  | "inquiry"
  | "inquiry_only"
  | "closed"
  | "past_date"
  | "too_far"
  | "deadline_passed"
  | "invalid_date"
  | "invalid_departure"
  | "mode_unavailable"
  | "select_departure";

const DAY_MS = 86400000;

const weekdays: Weekday[] = [
  "SU", "MO", "TU", "WE",
  "TH", "FR", "SA"
];

function localParts(date: Date, timezone: string) {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  });

  return Object.fromEntries(
    formatter.formatToParts(date)
      .filter(part => part.type !== "literal")
      .map(part => [part.type, part.value])
  );
}

export function getLocalDate(
  date: Date,
  timezone = "Africa/Cairo"
): string {
  const parts = localParts(date, timezone);

  return `${parts.year}-${parts.month}-${parts.day}`;
}

function parseDate(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const timestamp = Date.parse(
    `${value}T00:00:00Z`
  );

  if (!Number.isFinite(timestamp)) {
    return null;
  }

  if (
    new Date(timestamp).toISOString().slice(0, 10)
      !== value
  ) {
    return null;
  }

  return timestamp;
}

export function getWeekday(
  date: string
): Weekday | null {
  const timestamp = parseDate(date);

  if (timestamp === null) return null;

  return weekdays[
    new Date(timestamp).getUTCDay()
  ];
}

export function addCalendarDays(
  date: string,
  days: number
): string {
  const timestamp = parseDate(date);

  if (timestamp === null) {
    throw new Error("Invalid calendar date");
  }

  return new Date(timestamp + days * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

export function getSchedule(
  config: AvailabilityConfig,
  mode: BookingMode
): Schedule | null {
  const availability = config.availability;

  if (!availability) return null;

  return availability[mode] ?? availability;
}

export function localDepartureToUtc(
  date: string,
  time: string,
  timezone = "Africa/Cairo"
): Date | null {
  if (parseDate(date) === null) return null;

  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    return null;
  }

  const target = Date.parse(
    `${date}T${time}:00Z`
  );

  let guess = target;

  for (let i = 0; i < 4; i++) {
    const parts = localParts(
      new Date(guess),
      timezone
    );

    const represented = Date.parse(
      `${parts.year}-${parts.month}-${parts.day}` +
      `T${parts.hour}:${parts.minute}:${parts.second}Z`
    );

    const difference = target - represented;

    if (difference === 0) {
      return new Date(guess);
    }

    guess += difference;
  }

  return null;
}

export function checkAvailability(
  config: AvailabilityConfig,
  policies: BookingPolicies,
  mode: BookingMode,
  date: string,
  departure?: string,
  now = new Date()
) {
  const timezone = policies.timezone;

  const today = getLocalDate(now, timezone);

  const maximumDate = addCalendarDays(
    today,
    policies.maximumAdvanceBookingDays
  );

  const schedule = getSchedule(config, mode);

  const departureTimes =
    schedule?.departureTimes ?? [];

  const departurePeriods =
    schedule?.departurePeriods ?? [];

  const result = (
    status: AvailabilityStatus,
    reason: string
  ) => ({
    status,
    reason,
    date,
    mode,
    timezone,
    today,
    maximumDate,
    departureTimes,
    departurePeriods,

    // Inventory is not connected yet.
    inventoryConfirmed: false,
    canReserve: false
  });

  if (parseDate(date) === null) {
    return result(
      "invalid_date",
      "Please select a valid travel date."
    );
  }

  if (date < today) {
    return result(
      "past_date",
      "Travel dates cannot be in the past."
    );
  }

  if (date > maximumDate) {
    return result(
      "too_far",
      "Date exceeds the advance booking period."
    );
  }

  if (config.inquiryOnly) {
    return result(
      "inquiry_only",
      "Please request an individual offer."
    );
  }

  if (!config[mode]?.enabled) {
    return result(
      "mode_unavailable",
      "This booking option is unavailable."
    );
  }

  if (!schedule || !schedule.operatingDays.length) {
    return result(
      "inquiry",
      "Operating schedule requires confirmation."
    );
  }

  const weekday = getWeekday(date);

  if (
    !weekday ||
    !schedule.operatingDays.includes(weekday)
  ) {
    return result(
      "closed",
      "This experience does not operate on this day."
    );
  }

  if (
    departure &&
    !departureTimes.includes(departure) &&
    !departurePeriods.includes(departure)
  ) {
    return result(
      "invalid_departure",
      "Please select a valid departure."
    );
  }

  const departureUtc =
    departure && departureTimes.includes(departure)
      ? localDepartureToUtc(
          date,
          departure,
          timezone
        )
      : null;

  if (
    departureUtc &&
    departureUtc.getTime() <= now.getTime()
  ) {
    return result(
      "deadline_passed",
      "This departure has already passed."
    );
  }

  if (date === today) {
    return policies.sameDayBookingPolicy === "inquiry"
      ? result(
          "inquiry",
          "Same-day bookings require confirmation."
        )
      : result(
          "deadline_passed",
          "Same-day bookings are unavailable."
        );
  }

  if (!departureTimes.length) {
    return result(
      "inquiry",
      "Departure time requires confirmation."
    );
  }

  if (!departure) {
    return result(
      "select_departure",
      "Please select a departure time."
    );
  }

  if (!departureUtc) {
    return result(
      "invalid_departure",
      "Departure time could not be validated."
    );
  }

  const hoursUntilDeparture =
    (departureUtc.getTime() - now.getTime())
    / 3600000;

  if (
    hoursUntilDeparture <
    policies.minimumAdvanceBookingHours
  ) {
    return result(
      "deadline_passed",
      "Minimum advance booking notice not met."
    );
  }

  return result(
    "scheduled",
    "Scheduled departure. Inventory not yet confirmed."
  );
}
