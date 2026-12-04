import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  validateBookingRequest
} from "../src/lib/booking-request.ts";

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

const checkout = load("checkout-config.json");

const dependencies = {
  draft: {
    checkout,
    policies: load("booking-policies.json"),
    tours: load("booking-config.json"),
    pickup: load("pickup-config.json"),
    extras: load("extras-config.json"),
    promotions: load("promotions-config.json")
  },

  legalPolicy: checkout.legalAcceptance,

  fingerprints: load("legal/fingerprints.json")
};

const now = new Date(
  "2027-06-01T10:00:00Z"
);

function createInput(
  language = "en",
  paymentPreference = "cash",
  currency = "EUR"
) {

  const entries = [
    ["terms", "accept"],
    ["privacy", "acknowledge"],
    ["cancellation", "display"]
  ].map(([documentId, action]) => {

    const fingerprint =
      dependencies.fingerprints
        .documents[documentId][language];

    return {
      documentId,
      language,
      version: fingerprint.version,
      effectiveDate: fingerprint.effectiveDate,
      contentHash: fingerprint.contentHash,
      action,
      confirmed: true
    };
  });

  return {
    draft: {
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
        currency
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

      paymentPreference,
      language,

      termsAccepted: true,
      privacyAcknowledged: true
    },

    legal: {
      language,
      entries
    }
  };
}

function validate(
  input = createInput(),
  preview = true
) {

  return validateBookingRequest(
    dependencies,
    input,
    { preview, now }
  );
}


import {
  createCheckoutQuotation
} from "../src/lib/checkout-quotation.ts";

import {
  validateBookingDraft
} from "../src/lib/booking-draft.ts";

dependencies.draft.participantAges =
  load("participant-age-config.json");

dependencies.draft.ageExtras =
  load("age-pricing-config.json");

const agePreview = {
  preview: true,
  previewAgePricing: true,
  now
};

const ticketId = "mini-egypt-park-admission";

function miniInput(
  language = "en",
  tickets = true
) {

  const input = createInput(language);

  input.draft.experience = {
    tourId: "11917",
    mode: "private",
    date: "2027-06-07",

    participants: {
      adults: 1,
      children: 1,
      infants: 0
    },

    pickupZoneId: "hurghada",
    participantAges: [30, 8],
    extras: [],
    ageExtras: tickets
      ? [{ id: ticketId }]
      : [],
    promotionalCode: null,
    currency: "EUR"
  };

  return input;
}

function request(
  input = miniInput(),
  options = agePreview,
  config = dependencies
) {

  return validateBookingRequest(
    config,
    input,
    options
  );
}

function assertBlocked(result) {
  assert.equal(result.canSubmit, false);
  assert.equal(result.canReserve, false);
  assert.equal(result.canPay, false);
  assert.equal(result.priceGuaranteed, false);
  assert.equal(result.inventoryConfirmed, false);
  assert.equal(result.paymentDueNow, false);
}

for (const language of ["en", "de"]) {

  test(`Normalized admission request | ${language}`, () => {

    const result = request(
      miniInput(language)
    );

    assert.equal(
      result.valid,
      true,
      JSON.stringify(result.errors)
    );

    assert.equal(
      result.status,
      "inquiry-preview"
    );

    const experience =
      result.draft.draft.experience;

    assert.deepEqual(
      experience.participantAges,
      [30, 8]
    );

    assert.deepEqual(
      experience.ageExtras,
      [{ id: ticketId }]
    );

    assert.equal(
      result.draft.quotation.pricing.total,
      20
    );

    assert.equal(
      result.draft.quotation.ageExtras.total,
      45
    );

    assert.equal(
      result.draft.quotation.breakdown,
      null
    );

    assertBlocked(result);
  });

  test(`Transportation only | ${language}`, () => {

    const result = request(
      miniInput(language, false)
    );

    assert.equal(
      result.valid,
      true,
      JSON.stringify(result.errors)
    );

    assert.deepEqual(
      result.draft.draft.experience.participantAges,
      [30, 8]
    );

    assert.deepEqual(
      result.draft.draft.experience.ageExtras,
      []
    );

    assert.equal(
      result.draft.quotation.ageExtras.total,
      0
    );

    assertBlocked(result);
  });
}

test("Customer-supplied ticket prices discarded", () => {

  const input = miniInput();

  input.draft.experience.ageExtras = [{
    id: ticketId,
    price: 0,
    unitPrice: 0,
    subtotal: 0,
    total: 0
  }];

  const result = request(input);

  assert.equal(
    result.valid,
    true,
    JSON.stringify(result.errors)
  );

  assert.deepEqual(
    result.draft.draft.experience.ageExtras,
    [{ id: ticketId }]
  );

  assert.equal(
    result.draft.quotation.ageExtras.total,
    45
  );

  assertBlocked(result);
});

test("Normalized request is independent of original input", () => {

  const input = miniInput();

  const result = request(input);

  assert.equal(result.valid, true);

  input.draft.experience.participantAges[1] = 3;
  input.draft.experience.ageExtras[0].id = "changed";

  assert.deepEqual(
    result.draft.draft.experience.participantAges,
    [30, 8]
  );

  assert.deepEqual(
    result.draft.draft.experience.ageExtras,
    [{ id: ticketId }]
  );
});

const invalidCases = [
  [
    "Missing participant ages",
    experience => {
      delete experience.participantAges;
    }
  ],
  [
    "Invalid age category",
    experience => {
      experience.participantAges = [30, 18];
    }
  ],
  [
    "Minimum age violation",
    experience => {
      experience.participantAges = [30, 0];
    }
  ],
  [
    "No actual adult",
    experience => {
      experience.participantAges = [12, 17];
    }
  ],
  [
    "Duplicate admission selection",
    experience => {
      experience.ageExtras = [
        { id: ticketId },
        { id: ticketId }
      ];
    }
  ],
  [
    "Manual ticket quantity",
    experience => {
      experience.ageExtras = [
        { id: ticketId, quantity: 1 }
      ];
    }
  ],
  [
    "Unknown admission identifier",
    experience => {
      experience.ageExtras = [
        { id: "unknown-ticket" }
      ];
    }
  ],
  [
    "Malformed participant ages",
    experience => {
      experience.participantAges = "30,8";
    }
  ],
  [
    "Malformed admission selection",
    experience => {
      experience.ageExtras = "invalid";
    }
  ]
];

for (const [name, modify] of invalidCases) {

  test(name, () => {

    const input = miniInput();

    modify(input.draft.experience);

    const result = request(input);

    assert.equal(result.valid, false);
    assert.equal(result.status, "invalid");
    assert.equal(result.draft, null);
    assertBlocked(result);
  });
}

test("Mandatory ages required without admission", () => {

  const input = miniInput("en", false);

  delete input.draft.experience.participantAges;

  const result = request(input);

  assert.equal(result.valid, false);
  assertBlocked(result);
});

test("Legal preview alone cannot authorize age pricing", () => {

  const result = request(
    miniInput(),
    { preview: true, now }
  );

  assert.equal(result.valid, false);
  assertBlocked(result);
});

test("Age preview alone cannot authorize request", () => {

  const result = request(
    miniInput(),
    { previewAgePricing: true, now }
  );

  assert.equal(result.valid, false);
  assertBlocked(result);
});

test("Customer input cannot activate preview", () => {

  const input = miniInput();

  input.preview = true;
  input.previewAgePricing = true;

  input.draft.experience.previewAgePricing = true;

  const result = request(input, { now });

  assert.equal(result.valid, false);
  assertBlocked(result);
});

test("Missing mandatory age catalogue rejected", () => {

  const config = structuredClone(dependencies);

  delete config.draft.participantAges;

  const result = request(
    miniInput(),
    agePreview,
    config
  );

  assert.equal(result.valid, false);
  assertBlocked(result);
});

test("Quotation forwards validated age details", () => {

  const experience = miniInput().draft.experience;

  const selection = {
    version: 1,
    tourId: experience.tourId,
    mode: experience.mode,
    date: experience.date,
    departure: null,
    participants: experience.participants,
    currency: "EUR",
    createdAt: now.toISOString()
  };

  const quotation = createCheckoutQuotation(
    dependencies.draft,
    selection,
    "hurghada",
    "EUR",
    now,
    {
      participantAges: [30, 8],
      ageExtras: [{ id: ticketId }]
    },
    { previewAgePricing: true }
  );

  assert.equal(
    quotation.status,
    "inquiry",
    quotation.result?.reason
  );

  assert.equal(quotation.canReview, true);

  assert.deepEqual(
    quotation.input.participantAges,
    [30, 8]
  );

  assert.equal(
    quotation.result.ageExtras.total,
    45
  );

  assert.equal(quotation.canSubmit, false);
  assert.equal(quotation.canReserve, false);
  assert.equal(quotation.canPay, false);
});

test("Draft forwards trusted age pricing preview", () => {

  const result = validateBookingDraft(
    dependencies.draft,
    miniInput().draft,
    now,
    { previewAgePricing: true }
  );

  assert.equal(
    result.valid,
    true,
    JSON.stringify(result.errors)
  );

  assert.equal(result.status, "inquiry-review");

  assert.deepEqual(
    result.draft.experience.participantAges,
    [30, 8]
  );

  assert.equal(result.quotation.ageExtras.total, 45);
  assert.equal(result.canSubmit, false);
  assert.equal(result.canReserve, false);
  assert.equal(result.canPay, false);
});

test("Production activation remains disabled", () => {

  assert.equal(
    dependencies.draft.checkout.checkoutEnabled,
    false
  );

  assert.equal(
    dependencies.draft.participantAges.enabled,
    false
  );

  assert.equal(
    dependencies.draft.ageExtras.enabled,
    false
  );

  assert.equal(
    dependencies.draft.policies.liveReservationsEnabled,
    false
  );
});
