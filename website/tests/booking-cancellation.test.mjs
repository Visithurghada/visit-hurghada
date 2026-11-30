import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  calculateCancellation
} from "../src/lib/booking-cancellation.ts";

import {
  localDepartureToUtc
} from "../src/lib/booking-availability.ts";

const config = JSON.parse(
  readFileSync(
    new URL(
      "../src/data/checkout-config.json",
      import.meta.url
    ),
    "utf8"
  )
);

const policy = config.cancellation;

const departureAt =
  new Date("2027-06-07T02:00:00Z");

const base = {
  bookingState: "confirmed",
  event: "customer-cancellation",
  currency: "EUR",
  total: 208,
  amountPaid: 208,
  departureAt,
  requestedAt: new Date(
    departureAt.getTime() - 72 * 3600000
  )
};

const calculate = overrides =>
  calculateCancellation(
    policy,
    { ...base, ...overrides }
  );

const before = hours =>
  new Date(
    departureAt.getTime() - hours * 3600000
  );

const scenarios = [
  [96, 0],
  [72, 0],
  [49, 0],
  [48, 0],
  [47, 50],
  [36, 50],
  [24, 50],
  [12, 50],
  [1, 50]
];

for (const currency of ["EUR", "USD", "GBP"]) {

  for (const [hours, percent] of scenarios) {

    for (const paid of [0, 52, 104, 156, 208]) {

      test(
        `${currency} | ${hours}h | paid ${paid}`,
        () => {

          const result = calculate({
            currency,
            amountPaid: paid,
            requestedAt: before(hours)
          });

          const fee = 208 * percent / 100;

          assert.equal(result.valid, true);
          assert.equal(result.currency, currency);
          assert.equal(result.feePercent, percent);
          assert.equal(result.cancellationFee, fee);

          assert.equal(
            result.refundableAmount,
            Math.max(0, paid - fee)
          );

          assert.equal(
            result.outstandingFee,
            Math.max(0, fee - paid)
          );

          assert.equal(
            result.refundApprovalRequired,
            paid > fee
          );

          assert.equal(
            result.manualCollectionRequired,
            paid < fee
          );

          assert.equal(
            result.canExecuteRefund,
            false
          );
        }
      );
    }
  }
}

test("Exactly 48 hours is free", () => {
  const result = calculate({
    requestedAt: before(48)
  });

  assert.equal(result.cancellationFee, 0);
});

test("One millisecond inside deadline incurs fee", () => {
  const result = calculate({
    requestedAt: new Date(
      before(48).getTime() + 1
    )
  });

  assert.equal(result.cancellationFee, 104);
});

test("Operator cancellation returns full payment", () => {
  const result = calculate({
    event: "operator-cancellation",
    requestedAt: before(1)
  });

  assert.equal(result.cancellationFee, 0);
  assert.equal(result.refundableAmount, 208);
});

test("Operator cancellation without departure time", () => {
  const result = calculate({
    event: "operator-cancellation",
    departureAt: null
  });

  assert.equal(result.refundableAmount, 208);
});

test("Pending approval cancellation is free", () => {
  const result = calculate({
    bookingState: "pending-approval",
    departureAt: null,
    amountPaid: 0
  });

  assert.equal(result.cancellationFee, 0);
  assert.equal(result.outstandingFee, 0);
});

test("Verified paid no-show", () => {
  const result = calculate({
    event: "no-show",
    noShowVerified: true,
    requestedAt: before(-2)
  });

  assert.equal(result.cancellationFee, 208);
  assert.equal(result.refundableAmount, 0);
});

test("Verified unpaid no-show", () => {
  const result = calculate({
    event: "no-show",
    noShowVerified: true,
    requestedAt: before(-2),
    amountPaid: 0
  });

  assert.equal(result.outstandingFee, 208);
  assert.equal(result.manualCollectionRequired, true);
});

test("Unverified no-show requires review", () => {
  const result = calculate({
    event: "no-show",
    requestedAt: before(-2)
  });

  assert.equal(result.status, "manual-review");
});

test("Future no-show requires review", () => {
  const result = calculate({
    event: "no-show",
    noShowVerified: true,
    requestedAt: before(2)
  });

  assert.equal(result.status, "manual-review");
});

test("Unapproved booking cannot be no-show", () => {
  const result = calculate({
    event: "no-show",
    bookingState: "pending-approval"
  });

  assert.equal(result.status, "invalid");
});

test("Unconfirmed departure requires review", () => {
  const result = calculate({
    departureAt: null
  });

  assert.equal(result.status, "manual-review");
  assert.equal(result.cancellationFee, null);
});

test("Cancellation after departure requires review", () => {
  const result = calculate({
    requestedAt: before(-1)
  });

  assert.equal(result.status, "manual-review");
});

test("Previously refunded amounts are deducted", () => {
  const result = calculate({
    amountPreviouslyRefunded: 50
  });

  assert.equal(result.refundableAmount, 158);
});

test("Fully refunded booking cannot refund again", () => {
  const result = calculate({
    amountPreviouslyRefunded: 208
  });

  assert.equal(result.refundableAmount, 0);
  assert.equal(result.refundApprovalRequired, false);
});

test("Previous refunds exceed payment", () => {
  const result = calculate({
    amountPreviouslyRefunded: 209
  });

  assert.equal(result.status, "invalid");
});

test("Overpayment requires manual review", () => {
  const result = calculate({
    amountPaid: 209
  });

  assert.equal(result.status, "manual-review");
});

test("Negative payment rejected", () => {
  assert.equal(
    calculate({ amountPaid: -1 }).status,
    "invalid"
  );
});

test("Negative booking total rejected", () => {
  assert.equal(
    calculate({ total: -1 }).status,
    "invalid"
  );
});

test("Invalid monetary precision rejected", () => {
  assert.equal(
    calculate({ total: 208.123 }).status,
    "invalid"
  );
});

test("NaN payment rejected", () => {
  assert.equal(
    calculate({ amountPaid: NaN }).status,
    "invalid"
  );
});

test("Unsupported currency rejected", () => {
  assert.equal(
    calculate({ currency: "XYZ" }).status,
    "invalid"
  );
});

test("Invalid cancellation date rejected", () => {
  assert.equal(
    calculate({
      requestedAt: new Date("invalid")
    }).status,
    "invalid"
  );
});

test("Fractional-cent fee rounds correctly", () => {
  const result = calculate({
    total: 37.51,
    amountPaid: 37.51,
    requestedAt: before(24)
  });

  assert.equal(result.cancellationFee, 18.76);
  assert.equal(result.refundableAmount, 18.75);
});

test("Egyptian summer departure deadline", () => {
  const departure = localDepartureToUtc(
    "2027-06-07",
    "05:00",
    "Africa/Cairo"
  );

  assert.ok(departure);

  const result = calculate({
    departureAt: departure,
    requestedAt: new Date(
      departure.getTime() - 48 * 3600000
    )
  });

  assert.equal(result.cancellationFee, 0);
});

test("Egyptian winter departure deadline", () => {
  const departure = localDepartureToUtc(
    "2027-01-15",
    "05:00",
    "Africa/Cairo"
  );

  assert.ok(departure);

  const result = calculate({
    departureAt: departure,
    requestedAt: new Date(
      departure.getTime() - 48 * 3600000
    )
  });

  assert.equal(result.cancellationFee, 0);
});

test("Confirmed operational policies", () => {
  assert.equal(policy.refundProcessingDays, 14);
  assert.equal(policy.refundApproval, "manual");
  assert.equal(policy.unpaidFeePolicy, "manual-collection");
  assert.equal(policy.feeCalculationBasis, "total");
  assert.equal(policy.noShowVerificationRequired, true);
  assert.equal(policy.rescheduling.freeBeforeHours, 48);
  assert.equal(policy.rescheduling.subjectToAvailability, true);
});

test("Live checkout remains disabled", () => {
  assert.equal(config.checkoutEnabled, false);
});
