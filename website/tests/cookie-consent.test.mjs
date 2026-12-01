import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import {
  CONSENT_STORAGE_KEY,
  defaultPreferences,
  addConsentMonths,
  createConsentRecord,
  evaluateConsent,
  parseConsent,
  hasConsent,
  getRevokedCategories
} from "../src/lib/cookie-consent.ts";

const privacy = JSON.parse(
  fs.readFileSync(
    new URL(
      "../src/data/privacy-config.json",
      import.meta.url
    ),
    "utf8"
  )
);

const storage = JSON.parse(
  fs.readFileSync(
    new URL(
      "../src/data/storage-config.json",
      import.meta.url
    ),
    "utf8"
  )
);

const policy = privacy.consent;

const enabledPolicy = {
  ...policy,
  enabled: true
};

const now = new Date(
  "2026-12-01T12:00:00.000Z"
);

const categories = [
  "preferences",
  "marketing",
  "externalMedia"
];

const combinations = Array.from(
  { length: 8 },
  (_, index) => ({
    necessary: true,
    preferences: Boolean(index & 1),
    marketing: Boolean(index & 2),
    externalMedia: Boolean(index & 4)
  })
);

function createAccepted() {
  return createConsentRecord(
    enabledPolicy,
    "accept-all",
    undefined,
    now
  );
}

function assertSafeFallback(result, status) {
  assert.equal(result.status, status);
  assert.equal(result.record, null);
  assert.equal(result.requiresDecision, true);
  assert.deepEqual(
    result.preferences,
    defaultPreferences()
  );
}

// 1. Configuration and defaults

test("Consent storage key matches inventory", () => {
  assert.equal(
    CONSENT_STORAGE_KEY,
    storage.consentStorageKey
  );
});

test("Optional permissions disabled by default", () => {
  assert.deepEqual(defaultPreferences(), {
    necessary: true,
    preferences: false,
    marketing: false,
    externalMedia: false
  });
});

test("Default preferences are independent objects", () => {
  const first = defaultPreferences();
  first.marketing = true;

  assert.equal(
    defaultPreferences().marketing,
    false
  );
});

test("Production consent remains disabled", () => {
  assert.equal(policy.enabled, false);
});

test("Consent validity is twelve months", () => {
  assert.equal(policy.validityMonths, 12);
});

test("Necessary functionality remains available", () => {
  assert.equal(
    hasConsent("necessary", null, policy, now),
    true
  );
});

// 2. All eight optional permission combinations

for (const selection of combinations) {

  const label = categories
    .map(category =>
      `${category}=${selection[category]}`
    )
    .join(" | ");

  test(`Custom consent | ${label}`, () => {

    const record = createConsentRecord(
      enabledPolicy,
      "custom",
      selection,
      now
    );

    assert.deepEqual(
      record.preferences,
      selection
    );

    const result = evaluateConsent(
      record,
      enabledPolicy,
      now
    );

    assert.equal(result.status, "valid");
    assert.equal(result.requiresDecision, false);

    assert.deepEqual(
      result.preferences,
      selection
    );
  });

  test(`Category authorization | ${label}`, () => {

    const record = createConsentRecord(
      enabledPolicy,
      "custom",
      selection,
      now
    );

    for (const category of categories) {

      assert.equal(
        hasConsent(
          category,
          record,
          enabledPolicy,
          now
        ),
        selection[category]
      );
    }
  });

  test(`Disabled production gate | ${label}`, () => {

    const record = createConsentRecord(
      enabledPolicy,
      "custom",
      selection,
      now
    );

    for (const category of categories) {

      assert.equal(
        hasConsent(
          category,
          record,
          policy,
          now
        ),
        false
      );
    }
  });

  test(`Storage round trip | ${label}`, () => {

    const record = createConsentRecord(
      enabledPolicy,
      "custom",
      selection,
      now
    );

    const restored = parseConsent(
      JSON.stringify(record),
      enabledPolicy,
      now
    );

    assert.equal(restored.status, "valid");
    assert.deepEqual(restored.record, record);
  });
}

// 3. Accept all and reject all

test("Accept all enables every optional category", () => {
  const record = createAccepted();

  for (const category of categories) {
    assert.equal(
      record.preferences[category],
      true
    );
  }
});

test("Reject all disables every optional category", () => {
  const record = createConsentRecord(
    enabledPolicy,
    "reject-all",
    undefined,
    now
  );

  assert.deepEqual(
    record.preferences,
    defaultPreferences()
  );
});

test("Custom consent without selection is safe", () => {
  const record = createConsentRecord(
    enabledPolicy,
    "custom",
    undefined,
    now
  );

  assert.deepEqual(
    record.preferences,
    defaultPreferences()
  );
});

test("Necessary category cannot be disabled", () => {
  const record = createConsentRecord(
    enabledPolicy,
    "custom",
    { necessary: false },
    now
  );

  assert.equal(
    record.preferences.necessary,
    true
  );
});

test("Non-boolean selections do not grant consent", () => {
  const record = createConsentRecord(
    enabledPolicy,
    "custom",
    {
      preferences: "true",
      marketing: 1,
      externalMedia: "yes"
    },
    now
  );

  assert.deepEqual(
    record.preferences,
    defaultPreferences()
  );
});

// 4. Every possible consent transition

for (let previous = 0; previous < 8; previous++) {

  for (let next = 0; next < 8; next++) {

    test(
      `Consent transition ${previous} -> ${next}`,
      () => {

        const before = combinations[previous];
        const after = combinations[next];

        const expected = categories.filter(
          category =>
            before[category] === true &&
            after[category] === false
        );

        assert.deepEqual(
          getRevokedCategories(before, after),
          expected
        );
      }
    );
  }
}

// 5. Missing and malformed records

for (const value of [null, undefined]) {

  test(`Missing consent: ${value}`, () => {

    assertSafeFallback(
      evaluateConsent(value, enabledPolicy, now),
      "missing"
    );
  });
}

const malformed = [
  ["empty object", {}],
  ["array", []],
  ["boolean", true],
  ["number", 123],
  ["string", "accepted"],
  ["empty string", ""]
];

for (const [label, value] of malformed) {

  test(`Malformed record | ${label}`, () => {

    assertSafeFallback(
      evaluateConsent(value, enabledPolicy, now),
      "invalid"
    );
  });
}

for (const raw of [
  "{",
  "undefined",
  "{invalid-json}",
  "[",
  "not-json",
  ""
]) {

  test(`Corrupted JSON | ${raw}`, () => {

    assertSafeFallback(
      parseConsent(raw, enabledPolicy, now),
      "invalid"
    );
  });
}

// 6. Invalid record properties

const mutations = [
  ["schema version", { schemaVersion: 2 }],
  ["missing schema", { schemaVersion: undefined }],
  ["invalid action", { action: "unknown" }],
  ["missing action", { action: undefined }],
  ["invalid policy version", { policyVersion: 1 }],
  ["invalid creation date", { createdAt: "invalid" }],
  ["invalid expiry date", { expiresAt: "invalid" }],
  ["missing creation date", { createdAt: undefined }],
  ["missing expiry date", { expiresAt: undefined }],
  ["future creation date", {
    createdAt: "2027-01-01T12:00:00.000Z"
  }],
  ["extended expiry", {
    expiresAt: "2099-12-01T12:00:00.000Z"
  }],
  ["expiry before creation", {
    expiresAt: "2025-12-01T12:00:00.000Z"
  }],
  ["expiry equals creation", {
    expiresAt: now.toISOString()
  }],
  ["missing permissions", { preferences: undefined }],
  ["null permissions", { preferences: null }],
  ["array permissions", { preferences: [] }],
  ["necessary disabled", {
    preferences: {
      necessary: false,
      preferences: true,
      marketing: true,
      externalMedia: true
    }
  }],
  ["non-boolean marketing", {
    preferences: {
      necessary: true,
      preferences: true,
      marketing: "true",
      externalMedia: true
    }
  }],
  ["missing optional category", {
    preferences: {
      necessary: true,
      preferences: true,
      marketing: true
    }
  }],
  ["inconsistent accept-all", {
    preferences: defaultPreferences()
  }],
  ["inconsistent reject-all", {
    action: "reject-all"
  }]
];

for (const [label, mutation] of mutations) {

  test(`Invalid record | ${label}`, () => {

    const record = {
      ...createAccepted(),
      ...mutation
    };

    assertSafeFallback(
      evaluateConsent(record, enabledPolicy, now),
      "invalid"
    );

    for (const category of categories) {

      assert.equal(
        hasConsent(
          category,
          record,
          enabledPolicy,
          now
        ),
        false
      );
    }
  });
}

// 7. Expiration boundaries

const expiryOffsets = [
  [-86400000, "valid"],
  [-1000, "valid"],
  [-1, "valid"],
  [0, "expired"],
  [1, "expired"],
  [1000, "expired"],
  [86400000, "expired"]
];

for (const [offset, expected] of expiryOffsets) {

  test(`Expiration boundary | ${offset} ms`, () => {

    const record = createAccepted();

    const timestamp = new Date(
      new Date(record.expiresAt).getTime() + offset
    );

    const result = evaluateConsent(
      record,
      enabledPolicy,
      timestamp
    );

    assert.equal(result.status, expected);

    if (expected === "expired") {
      assertSafeFallback(result, "expired");
    }

    assert.equal(
      hasConsent(
        "marketing",
        record,
        enabledPolicy,
        timestamp
      ),
      expected === "valid"
    );
  });
}

// 8. Calendar month calculations

const calendarCases = [
  ["2026-01-31", 1, "2026-02-28"],
  ["2024-01-31", 1, "2024-02-29"],
  ["2024-02-29", 12, "2025-02-28"],
  ["2026-03-31", 1, "2026-04-30"],
  ["2026-05-31", 1, "2026-06-30"],
  ["2026-08-31", 1, "2026-09-30"],
  ["2026-10-31", 1, "2026-11-30"],
  ["2026-12-31", 1, "2027-01-31"],
  ["2026-12-01", 12, "2027-12-01"],
  ["2026-06-15", 6, "2026-12-15"]
];

for (const [start, months, expected] of calendarCases) {

  test(
    `Calendar expiry | ${start} + ${months} months`,
    () => {

      const date = new Date(
        `${start}T12:34:56.789Z`
      );

      const result = addConsentMonths(date, months);

      assert.equal(
        result.toISOString(),
        `${expected}T12:34:56.789Z`
      );

      assert.equal(
        date.toISOString(),
        `${start}T12:34:56.789Z`
      );
    }
  );
}

// 9. Invalid expiration inputs

for (const months of [
  0, -1, 13, 1.5, NaN, Infinity
]) {

  test(`Invalid expiry months | ${months}`, () => {

    assert.throws(() =>
      addConsentMonths(now, months)
    );
  });
}

test("Invalid expiry date rejected", () => {
  assert.throws(() =>
    addConsentMonths(new Date("invalid"), 12)
  );
});

// 10. Policy changes and invalid configurations

test("Policy version change requires renewal", () => {

  assertSafeFallback(
    evaluateConsent(
      createAccepted(),
      {
        ...enabledPolicy,
        version: "2.0.0"
      },
      now
    ),
    "version-mismatch"
  );
});

test("Policy validity change invalidates old record", () => {

  assertSafeFallback(
    evaluateConsent(
      createAccepted(),
      {
        ...enabledPolicy,
        validityMonths: 6
      },
      now
    ),
    "invalid"
  );
});

const invalidPolicies = [
  { version: "" },
  { version: " " },
  { version: null },
  { validityMonths: 0 },
  { validityMonths: 13 },
  { validityMonths: -1 },
  { validityMonths: 1.5 },
  { validityMonths: "12" },
  { nonEssentialDefault: true },
  { enabled: "true" }
];

for (const mutation of invalidPolicies) {

  test(
    `Invalid policy | ${JSON.stringify(mutation)}`,
    () => {

      const invalid = {
        ...enabledPolicy,
        ...mutation
      };

      assertSafeFallback(
        evaluateConsent(
          createAccepted(),
          invalid,
          now
        ),
        "invalid"
      );

      assert.throws(() =>
        createConsentRecord(
          invalid,
          "accept-all",
          undefined,
          now
        )
      );
    }
  );
}

test("Invalid decision timestamp rejected", () => {

  assert.throws(() =>
    createConsentRecord(
      enabledPolicy,
      "accept-all",
      undefined,
      new Date("invalid")
    )
  );
});

test("Invalid evaluation timestamp is safe", () => {

  assertSafeFallback(
    evaluateConsent(
      createAccepted(),
      enabledPolicy,
      new Date("invalid")
    ),
    "invalid"
  );
});

test("Unknown consent action rejected", () => {

  assert.throws(() =>
    createConsentRecord(
      enabledPolicy,
      "unknown",
      undefined,
      now
    )
  );
});

test("Unknown category cannot receive consent", () => {

  assert.equal(
    hasConsent(
      "unknown",
      createAccepted(),
      enabledPolicy,
      now
    ),
    false
  );
});

// 11. Record minimization and isolation

test("Consent record contains only expected fields", () => {

  assert.deepEqual(
    Object.keys(createAccepted()).sort(),
    [
      "schemaVersion",
      "policyVersion",
      "action",
      "createdAt",
      "expiresAt",
      "preferences"
    ].sort()
  );
});

test("Restored record removes unexpected fields", () => {

  const result = evaluateConsent(
    {
      ...createAccepted(),
      unexpectedField: "test",
      preferences: {
        ...createAccepted().preferences,
        unexpectedField: "test"
      }
    },
    enabledPolicy,
    now
  );

  assert.equal(result.status, "valid");

  assert.equal(
    "unexpectedField" in result.record,
    false
  );

  assert.equal(
    "unexpectedField" in result.record.preferences,
    false
  );
});

test("Evaluation does not mutate source record", () => {

  const record = createAccepted();
  const original = JSON.stringify(record);

  const result = evaluateConsent(
    record,
    enabledPolicy,
    now
  );

  result.preferences.marketing = false;

  assert.equal(
    JSON.stringify(record),
    original
  );
});

// 12. External service safeguards

for (const [name, service] of Object.entries(
  storage.externalServices
)) {

  test(`External service disabled | ${name}`, () => {

    assert.equal(service.enabled, false);
    assert.equal(service.consentRequired, true);
  });
}

test("Analytics remains disabled", () => {

  assert.equal(
    privacy.tracking.analytics.enabled,
    false
  );

  assert.equal(
    storage.analyticsEnabled,
    false
  );
});

test("Legal publication remains disabled", () => {

  assert.equal(
    privacy.publication.cookiePolicyApproved,
    false
  );

  assert.equal(
    storage.publicationApproved,
    false
  );
});
