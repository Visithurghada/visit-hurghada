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
    reviewedPrice: { currency, baseTotalMinor: 27050, displayTotalMinor: 27050 },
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

test("booking endpoint rejects cross-origin and oversized requests, then accepts approved checkout", async () => {
  const { createBookingRequestHandler } = await import("../src/server/booking-request-http.ts");
  const config = structuredClone(dependencies);
  config.draft.checkout.checkoutEnabled = true;
  config.legalPolicy.submissionEnabled = true;
  config.fingerprints.documentsApproved = true;
  const input = createInput();
  for (const entry of input.legal.entries) {
    entry.effectiveDate = "2027-01-01";
    Object.assign(config.fingerprints.documents[entry.documentId].en, {
      effectiveDate: entry.effectiveDate,
      published: true,
      status: "published"
    });
  }

  const origin = "https://booking.example.test";
  const key = "test_request_key_202706010001";
  let saved = 0;
  let allowRequest = true;
  const handle = createBookingRequestHandler(config, origin, async (id, record, mode) => {
    if (mode === "replay-only") return { status: "quote-changed" };
    saved++;
    assert.equal(id, key);
    assert.equal(record.notification.recipient, "info@visit-hurghada.de");
    assert.equal(record.quotation.breakdown.total, 270.5);
    return { status: "created", reference: "VH-TEST" };
  }, () => allowRequest, () => now);
  const post = (body, headers = {}) => handle(new Request(origin + "/api/booking-requests", {
    method: "POST",
    body,
    headers: {
      Origin: origin,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
      ...headers
    }
  }), "192.0.2.1");

  assert.equal((await post("{}", { Origin: "https://other.example.test" })).status, 403);
  assert.equal((await post("{}", { "Content-Type": "text/plain" })).status, 415);
  assert.equal((await post("{")).status, 400);
  assert.equal((await post(" ".repeat(16385))).status, 413);
  assert.equal((await post("{}")).status, 422);
  allowRequest = false;
  assert.equal((await post(JSON.stringify(input))).status, 429);
  assert.equal(saved, 0);

  allowRequest = true;
  assert.equal((await post(JSON.stringify({ ...input, reviewedPrice: undefined }))).status, 422);
  for (const reviewedPrice of [
    null,
    { ...input.reviewedPrice, currency: "GBP" },
    { ...input.reviewedPrice, baseTotalMinor: 27049 },
    { ...input.reviewedPrice, displayTotalMinor: 27051 }
  ]) {
    const changed = await post(JSON.stringify({ ...input, reviewedPrice }));
    assert.equal(changed.status, 409);
    assert.deepEqual(await changed.json(), { status: "quote-changed" });
  }
  assert.equal(saved, 0);
  const response = await post(JSON.stringify(input));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), {
    status: "pending-approval", reference: "VH-TEST", paymentDueNow: false
  });
  assert.equal(saved, 1);
});

test("an experience with inquiry pricing still creates a pending request when reviewed as an inquiry", async () => {
  const { receiveBookingRequest } = await import("../src/server/booking-request-intake.ts");
  const config = structuredClone(dependencies);
  config.draft.checkout.checkoutEnabled = true;
  config.legalPolicy.submissionEnabled = true;
  config.fingerprints.documentsApproved = true;
  const input = createInput();
  for (const entry of input.legal.entries) {
    entry.effectiveDate = "2027-01-01";
    Object.assign(config.fingerprints.documents[entry.documentId].en, {
      effectiveDate: entry.effectiveDate, published: true, status: "published"
    });
  }
  input.draft.experience.pickupZoneId = "unknown";
  input.reviewedPrice = null;
  const result = await receiveBookingRequest(config, async (_key, record, mode) => {
    assert.notEqual(mode, "replay-only");
    assert.equal(record.quotation.status, "inquiry");
    return { status: "created", reference: "VH-INQUIRY" };
  }, "test_request_key_202706010001", input, now);
  assert.deepEqual(result, { status: "pending-approval", reference: "VH-INQUIRY", paymentDueNow: false });
});

test("ordinary intake cannot store Liveaboard bookings even with checkout and legal gates enabled", async () => {
  const { receiveBookingRequest } = await import("../src/server/booking-request-intake.ts");
  const config = structuredClone(dependencies);
  config.draft.checkout.checkoutEnabled = true;
  config.legalPolicy.submissionEnabled = true;
  config.fingerprints.documentsApproved = true;
  const input = createInput();
  for (const entry of input.legal.entries) {
    entry.effectiveDate = "2027-01-01";
    Object.assign(config.fingerprints.documents[entry.documentId].en, {
      effectiveDate: entry.effectiveDate, published: true, status: "published"
    });
  }
  assert.equal(validateBookingRequest(config, input, { now }).valid, true);
  const store = async () => assert.fail("Liveaboard must not reach the ordinary booking store");
  config.draft.tours["3072"].bookingModule = "liveaboard";
  assert.deepEqual(await receiveBookingRequest(config, store, "test_request_key_202706010001", input, now), { status: "invalid" });
  delete config.draft.tours["3072"].bookingModule;
  config.draft.tours["11911"] = structuredClone(config.draft.tours["3072"]);
  config.draft.pickup["11911"] = structuredClone(config.draft.pickup["3072"]);
  config.draft.extras["11911"] = structuredClone(config.draft.extras["3072"]);
  input.draft.experience.tourId = "11911";
  assert.deepEqual(await receiveBookingRequest(config, store, "test_request_key_202706010001", input, now), { status: "invalid" });
});

test("database adapter returns the original reference for identical retries and rejects altered intent", async () => {
  const { createBookingRequestStore } = await import("../src/server/booking-request-store.ts");
  let stored;
  const store = createBookingRequestStore({
    async execute(sql, params) {
      if (sql.startsWith("INSERT")) {
        if (stored) throw Object.assign(new Error("Duplicate"), { code: "ER_DUP_ENTRY" });
        stored = { key: params[0], reference: params[1], intent_hash: params[2] };
        return [];
      }
      assert.equal(params[0], stored.key);
      return [[stored]];
    }
  });

  const request = {
    receivedAt: now.toISOString(),
    draft: createInput().draft,
    legalAcceptance: createInput().legal.entries,
    quotation: { total: 99 },
    notification: { recipient: "info@visit-hurghada.de" }
  };
  const key = "test_request_key_202706010001";
  const created = await store(key, request);
  assert.equal(created.status, "created");

  const retry = await store(key, {
    ...request, receivedAt: "2027-06-02T10:00:00Z", quotation: { total: 100 }
  });
  assert.deepEqual(retry, { status: "replayed", reference: created.reference });
  assert.deepEqual(await store(key, {
    ...request, draft: { ...request.draft, paymentPreference: "online" }
  }), { status: "conflict" });
});

test("transfer intake prices both approved legs and rejects invalid routes and unpriced add-ons", async () => {
  const { receiveBookingRequest } = await import("../src/server/booking-request-intake.ts");
  const config = structuredClone(dependencies);
  config.draft.checkout.checkoutEnabled = true;
  config.legalPolicy.submissionEnabled = true;
  config.fingerprints.documentsApproved = true;
  const { draft, legal } = createInput("en", "online");
  for (const entry of legal.entries) {
    entry.effectiveDate = "2027-01-01";
    Object.assign(config.fingerprints.documents[entry.documentId].en, {
      effectiveDate: entry.effectiveDate, published: true, status: "published"
    });
  }
  const input = {
    product: "transfer", customer: draft.customer, paymentPreference: "online",
    currency: "EUR", language: "en", legal,
    reviewedPrice: { currency: "EUR", baseTotalMinor: 32400, displayTotalMinor: 32400 },
    transfer: {
      from: "hurghada", to: "luxor", trip: "round-trip", vehicle: "minivan",
      passengers: 8, suitcases: 8, price: 1,
      outbound: { dateTime: "2027-06-07T08:30", pickup: "Hotel", dropoff: "Museum" },
      returning: { dateTime: "2027-06-07T17:00", pickup: "Museum", dropoff: "Hotel" }
    }
  };
  const key = "test_request_key_202706010001";
  const noStore = async () => assert.fail("Invalid transfer cannot reach the database");
  for (const customer of [
    undefined,
    ...["firstName", "lastName", "email", "phone"].flatMap(field => {
      const { [field]: omitted, ...incomplete } = input.customer;
      return [incomplete, { ...input.customer, [field]: "   " }];
    }),
    { ...input.customer, email: "invalid@" },
    { ...input.customer, phone: "no number" }
  ]) {
    assert.equal((await receiveBookingRequest(config, noStore, key, { ...input, customer }, now)).status, "invalid");
  }


  for (const transfer of [
    { ...input.transfer, from: "el-gouna", to: "cairo" },
    { ...input.transfer, extras: ["guide"] },
    { ...input.transfer, suitcases: 9 },
    { ...input.transfer, returning: { ...input.transfer.returning, dateTime: "2027-10-28T23:30" } }
  ]) {
    assert.equal((await receiveBookingRequest(config, noStore, key, { ...input, transfer }, now)).status, "invalid");
  }
  assert.equal((await receiveBookingRequest(config, noStore, key, { ...input, reviewedPrice: null }, now)).status, "invalid");
  const stale = { ...input, reviewedPrice: { ...input.reviewedPrice, baseTotalMinor: 1 } };
  const staleResult = await receiveBookingRequest(config, async (_key, _record, mode) => {
    assert.equal(mode, "replay-only");
    return { status: "quote-changed" };
  }, key, stale, now);
  assert.deepEqual(staleResult, { status: "quote-changed" });

  const result = await receiveBookingRequest(config, async (_key, record) => {
    assert.equal(record.product, "transfer");
    assert.equal(record.quotation.outboundCents, 17500);
    assert.equal(record.quotation.returnCents, 14900);
    assert.equal(record.quotation.totalCents, 32400);
    assert.equal(record.draft.transfer.price, undefined);
    assert.equal(record.draft.paymentPreference, "online");
    assert.equal(record.notification.recipient, "info@visit-hurghada.de");
    return { status: "created", reference: "VH-TRANSFER-TEST" };
  }, key, input, now);

  assert.deepEqual(result, {
    status: "pending-approval", reference: "VH-TRANSFER-TEST", paymentDueNow: false
  });
});

test("shared request sender coalesces duplicate submissions and retains each retry key", async t => {
  const { createBookingRequestSender, getBookingRequestReceipt } = await import("../src/lib/booking-request-client.ts");
  assert.match(getBookingRequestReceipt("en", "synthetic-reference"), /synthetic-reference.*No payment is due now/);
  assert.match(getBookingRequestReceipt("de", "synthetic-reference"), /synthetic-reference.*keine Zahlung erforderlich/);
  const calls = [];
  let releaseFirst;
  t.mock.method(globalThis, "fetch", async (_url, request) => {
    calls.push(request);
    if (calls.length === 1) return new Promise(resolve => { releaseFirst = resolve; });
    return Response.json({ status: "pending-approval", reference: "synthetic-reference" });
  });

  const send = createBookingRequestSender();
  const experience = { product: "experience", draft: { language: "en" } };
  const transfer = { product: "transfer", language: "de" };
  const first = send(experience);
  const concurrent = send(experience);
  assert.equal(first, concurrent);
  assert.equal(calls.length, 1);
  releaseFirst(new Response(null, { status: 503 }));
  assert.deepEqual(await first, { status: "unavailable" });

  assert.deepEqual(await send(transfer), { status: "received", reference: "synthetic-reference" });
  assert.deepEqual(await send(experience), { status: "received", reference: "synthetic-reference" });
  assert.notEqual(calls[0].headers["Idempotency-Key"], calls[1].headers["Idempotency-Key"]);
  assert.equal(calls[0].headers["Idempotency-Key"], calls[2].headers["Idempotency-Key"]);
  assert.equal(calls[0].body, calls[2].body);
  t.mock.method(globalThis, "fetch", async () => Response.json({ status: "quote-changed" }, { status: 409 }));
  assert.deepEqual(await send(experience), { status: "quote-changed" });
});
