export type CancellationEvent =
  | "customer-cancellation"
  | "operator-cancellation"
  | "no-show";

export type BookingState =
  | "pending-approval"
  | "confirmed";

export type CancellationStatus =
  | "calculated"
  | "manual-review"
  | "invalid";

export interface CancellationPolicy {
  freeCancellationEnabled: boolean;
  freeCancellationDeadlineHours: number;
  lateCancellationFeePercent: number;
  noShowFeePercent: number;
  operatorCancellationFeePercent: number;
  pendingApprovalCancellationFeePercent: number;
  feeCalculationBasis: string;
  unpaidFeePolicy: string;
  refundProcessingDays: number;
  refundApproval: string;
  noShowVerificationRequired: boolean;
}

export interface CancellationInput {
  bookingState: BookingState;
  event: CancellationEvent;
  currency: string;
  total: number;
  amountPaid: number;
  amountPreviouslyRefunded?: number;
  departureAt: Date | null;
  requestedAt: Date;
  noShowVerified?: boolean;
}

export interface CancellationResult {
  valid: boolean;
  status: CancellationStatus;
  reason: string;
  currency: string;
  bookingTotal: number;
  amountPaid: number;
  hoursBeforeDeparture: number | null;
  feePercent: number | null;
  cancellationFee: number | null;
  waivedAmount: number | null;
  refundableAmount: number | null;
  outstandingFee: number | null;
  refundApprovalRequired: boolean;
  manualCollectionRequired: boolean;
  refundProcessingDays: number;
  canExecuteRefund: false;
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

export function calculateCancellation(
  policy: CancellationPolicy,
  input: CancellationInput
): CancellationResult {

  const result = (
    status: CancellationStatus,
    reason: string,
    values: Partial<CancellationResult> = {}
  ): CancellationResult => ({
    valid: status === "calculated",
    status,
    reason,
    currency: input.currency,
    bookingTotal: input.total,
    amountPaid: input.amountPaid,
    hoursBeforeDeparture: null,
    feePercent: null,
    cancellationFee: null,
    waivedAmount: null,
    refundableAmount: null,
    outstandingFee: null,
    refundApprovalRequired: false,
    manualCollectionRequired: false,
    refundProcessingDays: policy.refundProcessingDays,
    ...values,
    canExecuteRefund: false
  });

  if (
    !["EUR", "USD", "GBP"].includes(input.currency)
  ) {
    return result("invalid", "Unsupported currency");
  }

  if (
    !["pending-approval", "confirmed"]
      .includes(input.bookingState)
  ) {
    return result("invalid", "Invalid booking state");
  }

  if (
    ![
      "customer-cancellation",
      "operator-cancellation",
      "no-show"
    ].includes(input.event)
  ) {
    return result("invalid", "Invalid cancellation event");
  }

  const totalCents = toCents(input.total);
  const paidCents = toCents(input.amountPaid);

  const refundedCents = toCents(
    input.amountPreviouslyRefunded ?? 0
  );

  if (
    totalCents === null ||
    paidCents === null ||
    refundedCents === null
  ) {
    return result("invalid", "Invalid monetary amount");
  }

  if (paidCents > totalCents) {
    return result(
      "manual-review",
      "Payment exceeds booking total"
    );
  }

  if (refundedCents > paidCents) {
    return result(
      "invalid",
      "Previous refunds exceed payments"
    );
  }

  if (!validDate(input.requestedAt)) {
    return result("invalid", "Invalid cancellation date");
  }

  if (
    input.departureAt !== null &&
    !validDate(input.departureAt)
  ) {
    return result("invalid", "Invalid departure date");
  }

  const percentages = [
    policy.lateCancellationFeePercent,
    policy.noShowFeePercent,
    policy.operatorCancellationFeePercent,
    policy.pendingApprovalCancellationFeePercent
  ];

  if (
    !percentages.every(
      value =>
        Number.isFinite(value) &&
        value >= 0 &&
        value <= 100
    ) ||
    !Number.isFinite(
      policy.freeCancellationDeadlineHours
    ) ||
    policy.freeCancellationDeadlineHours < 0 ||
    !Number.isInteger(policy.refundProcessingDays) ||
    policy.refundProcessingDays < 0
  ) {
    return result("invalid", "Invalid cancellation policy");
  }

  if (
    policy.feeCalculationBasis !== "total" ||
    policy.unpaidFeePolicy !== "manual-collection" ||
    policy.refundApproval !== "manual"
  ) {
    return result(
      "manual-review",
      "Unsupported cancellation policy"
    );
  }

  const hoursBeforeDeparture =
    input.departureAt === null
      ? null
      : (
          input.departureAt.getTime() -
          input.requestedAt.getTime()
        ) / 3600000;

  let feePercent: number;

  if (input.event === "operator-cancellation") {

    feePercent =
      policy.operatorCancellationFeePercent;

  } else if (
    input.bookingState === "pending-approval"
  ) {

    if (input.event === "no-show") {
      return result(
        "invalid",
        "Unapproved bookings cannot be marked no-show"
      );
    }

    feePercent =
      policy.pendingApprovalCancellationFeePercent;

  } else if (input.event === "no-show") {

    if (
      hoursBeforeDeparture === null ||
      hoursBeforeDeparture > 0
    ) {
      return result(
        "manual-review",
        "Departure must have occurred"
      );
    }

    if (
      policy.noShowVerificationRequired &&
      input.noShowVerified !== true
    ) {
      return result(
        "manual-review",
        "No-show requires administrator verification"
      );
    }

    feePercent = policy.noShowFeePercent;

  } else {

    if (hoursBeforeDeparture === null) {
      return result(
        "manual-review",
        "Departure time requires confirmation"
      );
    }

    if (hoursBeforeDeparture <= 0) {
      return result(
        "manual-review",
        "Departure has already started or passed",
        { hoursBeforeDeparture }
      );
    }

    feePercent =
      policy.freeCancellationEnabled &&
      hoursBeforeDeparture >=
        policy.freeCancellationDeadlineHours
        ? 0
        : policy.lateCancellationFeePercent;
  }

  const feeCents = Math.round(
    totalCents * (feePercent / 100)
  );

  const netPaidCents =
    paidCents - refundedCents;

  const refundCents = Math.max(
    0,
    netPaidCents - feeCents
  );

  const outstandingCents = Math.max(
    0,
    feeCents - netPaidCents
  );

  return result(
    "calculated",
    feePercent === 0
      ? "Free cancellation"
      : "Cancellation fee calculated",
    {
      hoursBeforeDeparture,
      feePercent,
      cancellationFee: feeCents / 100,
      waivedAmount:
        (totalCents - feeCents) / 100,
      refundableAmount: refundCents / 100,
      outstandingFee: outstandingCents / 100,
      refundApprovalRequired: refundCents > 0,
      manualCollectionRequired:
        outstandingCents > 0
    }
  );
}
