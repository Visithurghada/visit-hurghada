import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  validateBookingDraft
} from "../src/lib/booking-draft.ts";

function load(filename) {
  return JSON.parse(
    readFileSync(
      new URL(
        `../src/data/${filename}`,
        import.meta.url
      ),
      "utf8"
    )
  );
}

const dependencies = {
  checkout: load("checkout-config.json"),
  policies: load("booking-policies.json"),
  tours: load("booking-config.json"),
  pickup: load("pickup-config.json"),
  extras: load("extras-config.json"),
  promotions: load("promotions-config.json")
};

const now = new Date(
  "2027-06-01T10:00:00Z"
);

const base = {
  experience: {
    tourId: "3072",
    mode: "shared",
    date: "2027-06-07",
    departure: "05:00",

    participants: {
      adults: 2,
      children: 1,
      infants: 0
    },

    pickupZoneId: "el-gouna",
    extras: [],
    promotionalCode: null,
    currency: "EUR"
  },

  customer: {
    firstName: "Anna",
    lastName: "Müller",
    email: "anna@example.com",
    phone: "+49 170 1234567",
    country: "Germany",
    specialRequests: ""
  },

  accommodation: {
    hotelName: "Example Hotel",
    roomNumber: ""
  },

  paymentPreference: "cash",
  language: "en",
  termsAccepted: true,
  privacyAcknowledged: true
};

function validate(
  overrides = {},
  config = dependencies
) {

  return validateBookingDraft(
    config,
    {
      ...structuredClone(base),
      ...overrides
    },
    now
  );
}

test("Complete booking draft", () => {

  const result = validate();

  assert.equal(result.valid, true);
  assert.equal(
    result.status,
    "ready-for-review"
  );

  assert.equal(
    result.quotation.breakdown.total,
    270.50
  );

  assert.equal(result.errors.length, 0);
});

for (const language of ["en", "de"]) {

  for (const paymentPreference of [
    "cash", "online"
  ]) {

    for (const currency of [
      "EUR", "USD", "GBP"
    ]) {

      test(
        `${language} | ${paymentPreference} | ${currency}`,
        () => {

          const result = validate({
            language,
            paymentPreference,

            experience: {
              ...base.experience,
              currency
            }
          });

          assert.equal(result.valid, true);
          assert.equal(
            result.draft.language,
            language
          );

          assert.equal(
            result.draft.paymentPreference,
            paymentPreference
          );

          assert.equal(
            result.quotation.requestedCurrency,
            currency
          );

          assert.equal(
            result.paymentDueNow,
            false
          );
        }
      );
    }
  }
}

const names = [
  ["Anna", "Müller"],
  ["Jean-Pierre", "Dubois"],
  ["María", "García"],
  ["محمد", "أحمد"],
  ["李", "王"],
  ["Anne Marie", "O'Connor"],
  ["Łukasz", "Kowalski"]
];

for (const [firstName, lastName] of names) {

  test(
    `International name: ${firstName} ${lastName}`,
    () => {

      const result = validate({
        customer: {
          ...base.customer,
          firstName,
          lastName
        }
      });

      assert.equal(result.valid, true);
    }
  );
}

const invalidCustomers = [
  ["firstName", ""],
  ["firstName", "123"],
  ["firstName", "<script>"],
  ["firstName", "A".repeat(101)],
  ["lastName", ""],
  ["lastName", "123"],
  ["email", ""],
  ["email", "invalid"],
  ["email", "anna@example"],
  ["email", "anna @example.com"],
  ["phone", ""],
  ["phone", "01701234567"],
  ["phone", "+0123456789"],
  ["phone", "+123"],
  ["phone", "+49170ABC123"],
  ["country", "A".repeat(101)],
  ["specialRequests", "A".repeat(2001)]
];

for (const [field, value] of invalidCustomers) {

  test(
    `Reject invalid customer ${field}: ${value.length}`,
    () => {

      const result = validate({
        customer: {
          ...base.customer,
          [field]: value
        }
      });

      assert.equal(result.valid, false);

      assert.ok(
        result.errors.some(
          error =>
            error.field === `customer.${field}`
        )
      );
    }
  );
}

const phones = [
  ["+49 170 1234567", "+491701234567"],
  ["+20 100 1234567", "+201001234567"],
  ["+1 (202) 555-0123", "+12025550123"],
  ["+44 7700 900123", "+447700900123"]
];

for (const [phone, expected] of phones) {

  test(`Normalize phone ${phone}`, () => {

    const result = validate({
      customer: {
        ...base.customer,
        phone
      }
    });

    assert.equal(result.valid, true);

    assert.equal(
      result.draft.customer.phone,
      expected
    );
  });
}

test("Missing hotel rejected", () => {

  const result = validate({
    accommodation: {
      hotelName: "",
      roomNumber: ""
    }
  });

  assert.equal(result.valid, false);
});

test("Room number remains optional", () => {

  const result = validate();

  assert.equal(result.valid, true);
  assert.equal(
    result.draft.accommodation.roomNumber,
    ""
  );
});

test("Room number can contain letters", () => {

  const result = validate({
    accommodation: {
      hotelName: "Example Hotel",
      roomNumber: "A-205"
    }
  });

  assert.equal(result.valid, true);
});

test("Optional customer fields omitted", () => {

  const result = validate({
    customer: {
      firstName: "Anna",
      lastName: "Müller",
      email: "anna@example.com",
      phone: "+491701234567"
    }
  });

  assert.equal(result.valid, true);
});

test("Terms acceptance required", () => {

  assert.equal(
    validate({
      termsAccepted: false
    }).valid,
    false
  );
});

test("Privacy acknowledgement required", () => {

  assert.equal(
    validate({
      privacyAcknowledged: false
    }).valid,
    false
  );
});

test("String acceptance rejected", () => {

  assert.equal(
    validate({
      termsAccepted: "true"
    }).valid,
    false
  );
});

test("Unsupported language rejected", () => {

  assert.equal(
    validate({
      language: "unknown"
    }).valid,
    false
  );
});

test("Invalid payment method rejected", () => {

  assert.equal(
    validate({
      paymentPreference: "unknown"
    }).valid,
    false
  );
});

test("Disabled online payment rejected", () => {

  const config = structuredClone(
    dependencies
  );

  config.checkout.payment.online.enabled =
    false;

  assert.equal(
    validate(
      {
        paymentPreference: "online"
      },
      config
    ).valid,
    false
  );
});

test("Disabled cash payment rejected", () => {

  const config = structuredClone(
    dependencies
  );

  config.checkout.payment.cash.enabled =
    false;

  assert.equal(
    validate({}, config).valid,
    false
  );
});

test("Unknown pickup zone enters inquiry review", () => {

  const result = validate({
    experience: {
      ...base.experience,
      pickupZoneId: "unknown"
    }
  });

  assert.equal(result.valid, true);

  assert.equal(
    result.status,
    "inquiry-review"
  );

  assert.equal(
    result.quotation.breakdown,
    null
  );
});

test("Invalid quotation prevents review", () => {

  const result = validate({
    experience: {
      ...base.experience,
      date: "2020-01-01"
    }
  });

  assert.equal(result.valid, false);
  assert.equal(result.draft, null);
});

test("Customer supplied price cannot override quotation", () => {

  const result = validate({
    experience: {
      ...base.experience,
      total: 1,
      convertedTotal: 1
    }
  });

  assert.equal(result.valid, true);

  assert.equal(
    result.quotation.breakdown.total,
    270.50
  );
});

test("Draft cannot submit reserve or collect payment", () => {

  const result = validate();

  assert.equal(result.canSubmit, false);
  assert.equal(result.canReserve, false);
  assert.equal(result.canPay, false);
  assert.equal(result.paymentDueNow, false);

  assert.equal(
    result.manualApprovalRequired,
    true
  );
});

test("Missing draft structure rejected", () => {

  const result = validateBookingDraft(
    dependencies,
    null,
    now
  );

  assert.equal(result.valid, false);
});

test("Required room number policy enforced", () => {

  const config = structuredClone(
    dependencies
  );

  config.checkout.pickup.roomNumberRequired =
    true;

  const result = validate({}, config);

  assert.equal(result.valid, false);
});

test("Disabled guest checkout rejected", () => {

  const config = structuredClone(
    dependencies
  );

  config.checkout.customer.guestCheckoutEnabled =
    false;

  assert.equal(
    validate({}, config).valid,
    false
  );
});

test("Customer whitespace normalized", () => {

  const result = validate({
    customer: {
      ...base.customer,
      firstName: "  Anna  ",
      lastName: "  Müller  ",
      email: "  anna@example.com  "
    }
  });

  assert.equal(result.valid, true);

  assert.equal(
    result.draft.customer.firstName,
    "Anna"
  );

  assert.equal(
    result.draft.customer.lastName,
    "Müller"
  );

  assert.equal(
    result.draft.customer.email,
    "anna@example.com"
  );
});
