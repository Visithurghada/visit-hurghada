export type ReschedulingStatus =
  | "eligible"
  | "manual-review"
  | "unavailable"
  | "invalid";

export type DepartureAvailability =
  | "scheduled"
  | "inquiry"
  | "unavailable";

export interface ReschedulingPolicy {
  enabled: boolean;
  freeBeforeHours: number;
  subjectToAvailability: boolean;
  lateReschedulingPolicy: string;
  higherPricePolicy: string;
  lowerPricePolicy: string;
  approval: string;
  currencyPolicy: string;
  preserveOriginalBookingUntilApproval: boolean;
  requireInventoryConfirmation: boolean;
}

export interface ReschedulingInput {
  bookingState: "confirmed" | "pending-approval";
  originalCurrency: string;
  proposedCurrency: string;
  originalTotal: number;
  proposedTotal: number;
  amountPaid: number;
  originalDepartureAt: Date | null;
  proposedDepartureAt: Date | null;
  requestedAt: Date;
  availability: DepartureAvailability;
  inventoryConfirmed: boolean;
}

export interface ReschedulingResult {
  valid: boolean;
  status: ReschedulingStatus;
  reason: string;
  currency: string;
  originalTotal: number;
  proposedTotal: number;
  hoursBeforeDeparture: number | null;
  priceDifference: number | null;
  additionalCharge: number | null;
  revisedTotal: number | null;
  amountPaid: number;
  outstandingBalance: number | null;
  refundableAmount: number | null;
  reschedulingFee: number | null;
  inventoryConfirmationRequired: boolean;
  administratorApprovalRequired: boolean;
  originalBookingPreserved: true;
  canModifyBooking: false;
}

function toCents(value: number): number | null {
  if (!Number.isFinite(value) || value < 0) {
    return null;
  }

  const cents = Math.round(value * 100);

  if (!Number.isSafeInteger(cents)) {
    return null;
  }

  if (Math.abs(value * 100 - cents) > 0.000001) {
    return null;
  }

  return cents;
}

function validDate(value: unknown): value is Date {
  return (
    value instanceof Date &&
    Number.isFinite(value.getTime())
  );
}

export function calculateRescheduling(
  policy: ReschedulingPolicy,
  input: ReschedulingInput
): ReschedulingResult {

  const result = (
    status: ReschedulingStatus,
    reason: string,
    values: Partial<ReschedulingResult> = {}
  ): ReschedulingResult => ({
    valid: status === "eligible",
    status,
    reason,
    currency: input.originalCurrency,
    originalTotal: input.originalTotal,
    proposedTotal: input.proposedTotal,
    hoursBeforeDeparture: null,
    priceDifference: null,
    additionalCharge: null,
    revisedTotal: null,
    amountPaid: input.amountPaid,
    outstandingBalance: null,
    refundableAmount: null,
    reschedulingFee: null,
    inventoryConfirmationRequired: true,
    administratorApprovalRequired: true,
    ...values,
    originalBookingPreserved: true,
    canModifyBooking: false
  });

  if (!policy.enabled) {
    return result(
      "unavailable",
      "Rescheduling is disabled"
    );
  }

  if (
    !Number.isFinite(policy.freeBeforeHours) ||
    policy.freeBeforeHours < 0
  ) {
    return result("invalid", "Invalid rescheduling policy");
  }

  if (
    policy.higherPricePolicy !== "charge" ||
    policy.lowerPricePolicy !== "preserve" ||
    policy.approval !== "manual" ||
    policy.currencyPolicy !== "original-booking-currency" ||
    policy.lateReschedulingPolicy !== "manual-review" ||
    policy.subjectToAvailability !== true ||
    policy.requireInventoryConfirmation !== true ||
    policy.preserveOriginalBookingUntilApproval !== true
  ) {
    return result(
      "manual-review",
      "Unsupported rescheduling policy"
    );
  }

  if (input.bookingState !== "confirmed") {
    return result(
      "manual-review",
      "Only confirmed bookings can be rescheduled"
    );
  }

  if (
    !["EUR", "USD", "GBP"].includes(
      input.originalCurrency
    )
  ) {
    return result("invalid", "Unsupported currency");
  }

  if (
    input.originalCurrency !== input.proposedCurrency
  ) {
    return result(
      "manual-review",
      "Booking currencies must match"
    );
  }

  const originalCents = toCents(input.originalTotal);
  const proposedCents = toCents(input.proposedTotal);
  const paidCents = toCents(input.amountPaid);

  if (
    originalCents === null ||
    proposedCents === null ||
    paidCents === null
  ) {
    return result("invalid", "Invalid monetary amount");
  }

  if (paidCents > originalCents) {
    return result(
      "manual-review",
      "Payment exceeds original booking total"
    );
  }

  if (!validDate(input.requestedAt)) {
    return result("invalid", "Invalid request date");
  }

  if (
    input.originalDepartureAt === null ||
    input.proposedDepartureAt === null
  ) {
    return result(
      "manual-review",
      "Departure time requires confirmation"
    );
  }

  if (
    !validDate(input.originalDepartureAt) ||
    !validDate(input.proposedDepartureAt)
  ) {
    return result("invalid", "Invalid departure date");
  }

  const requestedAt = input.requestedAt.getTime();
  const originalAt = input.originalDepartureAt.getTime();
  const proposedAt = input.proposedDepartureAt.getTime();

  const hoursBeforeDeparture =
    (originalAt - requestedAt) / 3600000;

  if (originalAt <= requestedAt) {
    return result(
      "manual-review",
      "Original departure has started or passed",
      { hoursBeforeDeparture }
    );
  }

  if (proposedAt <= requestedAt) {
    return result(
      "unavailable",
      "Proposed departure has already passed",
      { hoursBeforeDeparture }
    );
  }

  if (originalAt === proposedAt) {
    return result(
      "invalid",
      "Proposed departure matches original departure"
    );
  }

  if (
    !["scheduled", "inquiry", "unavailable"]
      .includes(input.availability)
  ) {
    return result("invalid", "Invalid availability status");
  }

  if (input.availability === "unavailable") {
    return result(
      "unavailable",
      "Proposed departure is unavailable",
      { hoursBeforeDeparture }
    );
  }

  if (
    hoursBeforeDeparture < policy.freeBeforeHours
  ) {
    return result(
      "manual-review",
      "Late rescheduling requires manual review",
      { hoursBeforeDeparture }
    );
  }

  if (input.availability === "inquiry") {
    return result(
      "manual-review",
      "Proposed departure requires confirmation",
      { hoursBeforeDeparture }
    );
  }

  const priceDifference =
    proposedCents - originalCents;

  const additionalCharge = Math.max(
    0,
    priceDifference
  );

  const revisedTotal = Math.max(
    originalCents,
    proposedCents
  );

  const outstandingBalance = Math.max(
    0,
    revisedTotal - paidCents
  );

  const financialValues = {
    hoursBeforeDeparture,
    priceDifference: priceDifference / 100,
    additionalCharge: additionalCharge / 100,
    revisedTotal: revisedTotal / 100,
    outstandingBalance: outstandingBalance / 100,
    refundableAmount: 0,
    reschedulingFee: 0,
    inventoryConfirmationRequired:
      input.inventoryConfirmed !== true
  };

  if (input.inventoryConfirmed !== true) {
    return result(
      "manual-review",
      "Inventory confirmation required",
      financialValues
    );
  }

  return result(
    "eligible",
    "Eligible for administrator approval",
    financialValues
  );
}
