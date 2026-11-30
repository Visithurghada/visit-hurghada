import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  calculateRescheduling
} from "../src/lib/booking-rescheduling.ts";

const config = JSON.parse(
  readFileSync(
    new URL(
      "../src/data/checkout-config.json",
      import.meta.url
    ),
    "utf8"
  )
);

const policy = config.cancellation.rescheduling;

const originalDepartureAt =
  new Date("2027-06-07T02:00:00Z");

const proposedDepartureAt =
  new Date("2027-06-09T02:00:00Z");

const before = hours =>
  new Date(
    originalDepartureAt.getTime() -
    hours * 3600000
  );

const base = {
  bookingState: "confirmed",
  originalCurrency: "EUR",
  proposedCurrency: "EUR",
  originalTotal: 200,
  proposedTotal: 250,
  amountPaid: 200,
  originalDepartureAt,
  proposedDepartureAt,
  requestedAt: before(72),
  availability: "scheduled",
  inventoryConfirmed: true
};

const calculate = overrides =>
  calculateRescheduling(
    policy,
    { ...base, ...overrides }
  );

for (const currency of ["EUR", "USD", "GBP"]) {

  for (const proposedTotal of [
    150, 180, 200, 220, 250, 300
  ]) {

    for (const amountPaid of [
      0, 50, 100, 150, 200
    ]) {

      test(
        `${currency} | new ${proposedTotal} | paid ${amountPaid}`,
        () => {

          const result = calculate({
            originalCurrency: currency,
            proposedCurrency: currency,
            proposedTotal,
            amountPaid
          });

          const revised = Math.max(
            200,
            proposedTotal
          );

          assert.equal(result.valid, true);
          assert.equal(result.status, "eligible");
          assert.equal(result.currency, currency);

          assert.equal(
            result.priceDifference,
            proposedTotal - 200
          );

          assert.equal(
            result.additionalCharge,
            Math.max(0, proposedTotal - 200)
          );

          assert.equal(
            result.revisedTotal,
            revised
          );

          assert.equal(
            result.outstandingBalance,
            revised - amountPaid
          );

          assert.equal(result.refundableAmount, 0);
          assert.equal(result.reschedulingFee, 0);

          assert.equal(
            result.administratorApprovalRequired,
            true
          );

          assert.equal(
            result.originalBookingPreserved,
            true
          );

          assert.equal(
            result.canModifyBooking,
            false
          );
        }
      );
    }
  }
}

for (const hours of [96, 72, 49, 48]) {
  test(`Eligible with ${hours} hours notice`, () => {
    const result = calculate({
      requestedAt: before(hours)
    });

    assert.equal(result.status, "eligible");
    assert.equal(result.reschedulingFee, 0);
  });
}

for (const hours of [47, 24, 12, 1]) {
  test(`Manual review with ${hours} hours notice`, () => {
    const result = calculate({
      requestedAt: before(hours)
    });

    assert.equal(result.status, "manual-review");
    assert.equal(result.reschedulingFee, null);
  });
}

test("One millisecond inside deadline", () => {
  const result = calculate({
    requestedAt: new Date(
      before(48).getTime() + 1
    )
  });

  assert.equal(result.status, "manual-review");
});

test("Original departure already passed", () => {
  assert.equal(
    calculate({
      requestedAt: before(-1)
    }).status,
    "manual-review"
  );
});

test("Unavailable departure rejected", () => {
  assert.equal(
    calculate({
      availability: "unavailable"
    }).status,
    "unavailable"
  );
});

test("Inquiry departure requires review", () => {
  assert.equal(
    calculate({
      availability: "inquiry"
    }).status,
    "manual-review"
  );
});

test("Scheduled departure is not confirmed inventory", () => {
  const result = calculate({
    inventoryConfirmed: false
  });

  assert.equal(result.status, "manual-review");
  assert.equal(result.valid, false);
  assert.equal(result.revisedTotal, 250);
  assert.equal(result.additionalCharge, 50);
  assert.equal(result.inventoryConfirmationRequired, true);
  assert.equal(result.canModifyBooking, false);
});

test("Confirmed inventory still requires approval", () => {
  const result = calculate({
    inventoryConfirmed: true
  });

  assert.equal(result.status, "eligible");
  assert.equal(result.administratorApprovalRequired, true);
  assert.equal(result.canModifyBooking, false);
});

test("Original departure unconfirmed", () => {
  assert.equal(
    calculate({
      originalDepartureAt: null
    }).status,
    "manual-review"
  );
});

test("Proposed departure unconfirmed", () => {
  assert.equal(
    calculate({
      proposedDepartureAt: null
    }).status,
    "manual-review"
  );
});

test("Same departure rejected", () => {
  assert.equal(
    calculate({
      proposedDepartureAt: originalDepartureAt
    }).status,
    "invalid"
  );
});

test("Proposed departure in past rejected", () => {
  assert.equal(
    calculate({
      proposedDepartureAt: before(96)
    }).status,
    "unavailable"
  );
});

test("Different booking currencies require review", () => {
  assert.equal(
    calculate({
      proposedCurrency: "USD"
    }).status,
    "manual-review"
  );
});

test("Unsupported currency rejected", () => {
  assert.equal(
    calculate({
      originalCurrency: "XYZ",
      proposedCurrency: "XYZ"
    }).status,
    "invalid"
  );
});

test("Pending booking requires review", () => {
  assert.equal(
    calculate({
      bookingState: "pending-approval"
    }).status,
    "manual-review"
  );
});

test("Overpayment requires review", () => {
  assert.equal(
    calculate({
      amountPaid: 201
    }).status,
    "manual-review"
  );
});

for (const field of [
  "originalTotal",
  "proposedTotal",
  "amountPaid"
]) {

  for (const value of [
    -1, NaN, Infinity, 10.123
  ]) {

    test(`Reject invalid ${field}: ${value}`, () => {
      assert.equal(
        calculate({
          [field]: value
        }).status,
        "invalid"
      );
    });
  }
}

test("Invalid request date rejected", () => {
  assert.equal(
    calculate({
      requestedAt: new Date("invalid")
    }).status,
    "invalid"
  );
});

test("Invalid departure date rejected", () => {
  assert.equal(
    calculate({
      proposedDepartureAt: new Date("invalid")
    }).status,
    "invalid"
  );
});

test("Decimal price difference calculated exactly", () => {
  const result = calculate({
    originalTotal: 198.50,
    proposedTotal: 217.75,
    amountPaid: 198.50
  });

  assert.equal(result.additionalCharge, 19.25);
  assert.equal(result.outstandingBalance, 19.25);
});

test("Cheaper departure preserves original price", () => {
  const result = calculate({
    proposedTotal: 150
  });

  assert.equal(result.revisedTotal, 200);
  assert.equal(result.additionalCharge, 0);
  assert.equal(result.refundableAmount, 0);
});

test("Disabled rescheduling policy", () => {
  const result = calculateRescheduling(
    { ...policy, enabled: false },
    base
  );

  assert.equal(result.status, "unavailable");
});

test("Unsupported pricing policy requires review", () => {
  const result = calculateRescheduling(
    { ...policy, lowerPricePolicy: "refund" },
    base
  );

  assert.equal(result.status, "manual-review");
});

test("Confirmed rescheduling configuration", () => {
  assert.equal(policy.freeBeforeHours, 48);
  assert.equal(policy.higherPricePolicy, "charge");
  assert.equal(policy.lowerPricePolicy, "preserve");
  assert.equal(policy.approval, "manual");
  assert.equal(policy.requireInventoryConfirmation, true);
  assert.equal(
    policy.preserveOriginalBookingUntilApproval,
    true
  );
});

test("Live checkout remains disabled", () => {
  assert.equal(config.checkoutEnabled, false);
});
