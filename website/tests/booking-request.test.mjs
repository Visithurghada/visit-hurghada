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

test("Complete booking request preview", () => {

  const result = validate();

  assert.equal(result.valid, true);
  assert.equal(result.status, "booking-preview");

  assert.equal(
    result.draft.quotation.breakdown.total,
    270.5
  );

  assert.equal(
    result.legal.status,
    "preview-only"
  );

  assert.equal(result.legal.entries.length, 3);
});

for (const language of ["en", "de"]) {
  for (const payment of ["cash", "online"]) {
    for (const currency of ["EUR", "USD", "GBP"]) {

      test(`${language} | ${payment} | ${currency}`, () => {

        const result = validate(
          createInput(language, payment, currency)
        );

        assert.equal(result.valid, true);

        assert.equal(
          result.draft.quotation.requestedCurrency,
          currency
        );

        assert.equal(
          result.draft.draft.language,
          language
        );
      });
    }
  }
}

test("Draft documents rejected outside preview", () => {

  const result = validate(createInput(), false);

  assert.equal(result.valid, false);
  assert.equal(result.status, "invalid");
  assert.equal(result.draft, null);
  assert.equal(result.legal, null);
});

test("Terms acceptance required", () => {

  const input = createInput();

  input.draft.termsAccepted = false;

  assert.equal(validate(input).valid, false);
});

test("Privacy acknowledgement required", () => {

  const input = createInput();

  input.draft.privacyAcknowledged = false;

  assert.equal(validate(input).valid, false);
});

for (const documentId of [
  "terms",
  "privacy",
  "cancellation"
]) {

  test(`Legal confirmation required: ${documentId}`, () => {

    const input = createInput();

    input.legal.entries.find(
      entry => entry.documentId === documentId
    ).confirmed = false;

    assert.equal(validate(input).valid, false);
  });

  test(`Missing legal document: ${documentId}`, () => {

    const input = createInput();

    input.legal.entries =
      input.legal.entries.filter(
        entry => entry.documentId !== documentId
      );

    assert.equal(validate(input).valid, false);
  });

  test(`Outdated legal version: ${documentId}`, () => {

    const input = createInput();

    input.legal.entries.find(
      entry => entry.documentId === documentId
    ).version = "0.9.0";

    assert.equal(validate(input).valid, false);
  });

  test(`Manipulated fingerprint: ${documentId}`, () => {

    const input = createInput();

    input.legal.entries.find(
      entry => entry.documentId === documentId
    ).contentHash = "0".repeat(64);

    assert.equal(validate(input).valid, false);
  });
}

test("Language mismatch rejected", () => {

  const input = createInput();

  input.legal.language = "de";

  assert.equal(validate(input).valid, false);
});

test("Invalid customer email rejected", () => {

  const input = createInput();

  input.draft.customer.email = "invalid";

  assert.equal(validate(input).valid, false);
});

test("Invalid departure rejected", () => {

  const input = createInput();

  input.draft.experience.date = "2027-06-08";

  assert.equal(validate(input).valid, false);
});

test("Unknown pickup zone becomes inquiry preview", () => {

  const input = createInput();

  input.draft.experience.pickupZoneId =
    "unknown-zone";

  const result = validate(input);

  assert.equal(result.valid, true);
  assert.equal(result.status, "inquiry-preview");

  assert.equal(
    result.draft.quotation.breakdown,
    null
  );
});

test("Injected price cannot override quotation", () => {

  const input = createInput();

  input.draft.experience.total = 1;
  input.draft.experience.confirmed = true;

  const result = validate(input);

  assert.equal(result.valid, true);

  assert.equal(
    result.draft.quotation.breakdown.total,
    270.5
  );

  assert.equal(
    "total" in result.draft.draft.experience,
    false
  );

  assert.equal(
    "confirmed" in result.draft.draft.experience,
    false
  );
});

test("Original input remains unchanged", () => {

  const input = createInput();

  const original = structuredClone(input);

  validate(input);

  assert.deepEqual(input, original);
});

test("Missing request rejected", () => {

  assert.equal(validate(null).valid, false);
});

test("Missing legal input rejected", () => {

  const input = createInput();

  delete input.legal;

  assert.equal(validate(input).valid, false);
});

test("Invalid validation date rejected", () => {

  const result = validateBookingRequest(
    dependencies,
    createInput(),
    {
      preview: true,
      now: new Date("invalid")
    }
  );

  assert.equal(result.valid, false);
});

test("Preview cannot authorize booking or payment", () => {

  const result = validate();

  assert.equal(result.canSubmit, false);
  assert.equal(result.canReserve, false);
  assert.equal(result.canPay, false);

  assert.equal(result.inventoryConfirmed, false);
  assert.equal(result.priceGuaranteed, false);
  assert.equal(result.paymentDueNow, false);

  assert.equal(result.manualApprovalRequired, true);
  assert.equal(result.serverValidationRequired, true);
  assert.equal(result.serverTimestampRequired, true);
  assert.equal(result.permanentRecordRequired, true);
});

test("server intake keeps submission off until checkout and legal approval gates are enabled", async () => {
  const { receiveBookingRequest } = await import("../src/server/booking-request-intake.ts");
  const store = async () => assert.fail("Disabled or invalid requests must not be stored");
  const key = "test_request_key_202706010001";
  const config = structuredClone(dependencies);
  assert.deepEqual(await receiveBookingRequest(config, store, key, createInput(), now), {
    status: "unavailable"
  });

  config.draft.checkout.checkoutEnabled = true;
  config.legalPolicy.submissionEnabled = true;
  assert.deepEqual(await receiveBookingRequest(config, store, key, createInput(), now), {
    status: "invalid"
  });
});

test("server intake stores a normalized request and notification for manual approval", async () => {
  const { receiveBookingRequest } = await import("../src/server/booking-request-intake.ts");
  const config = structuredClone(dependencies);
  config.draft.checkout.checkoutEnabled = true;
  config.legalPolicy.submissionEnabled = true;
  config.fingerprints.documentsApproved = true;
  const key = "test_request_key_202706010001";

  for (const payment of ["cash", "online"]) {
    const input = createInput("en", payment);
    for (const entry of input.legal.entries) {
      entry.effectiveDate = "2027-01-01";
      Object.assign(config.fingerprints.documents[entry.documentId].en, {
        effectiveDate: entry.effectiveDate,
        published: true,
        status: "published"
      });
    }

    const store = async (id, request) => {
      assert.equal(id, key);
      assert.equal(request.receivedAt, now.toISOString());
      assert.equal(request.draft.paymentPreference, payment);
      assert.equal(request.quotation.breakdown.total, 270.5);
      assert.equal(request.legalAcceptance.length, 3);
      assert.equal(request.notification.recipient, "info@visit-hurghada.de");
      return { status: "created", reference: "VH-TEST" };
    };

    assert.deepEqual(await receiveBookingRequest(config, store, key, input, now), {
      status: "pending-approval", reference: "VH-TEST", paymentDueNow: false
    });
  }
});
