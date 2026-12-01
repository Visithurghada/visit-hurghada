import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

import {
  validateLegalAcceptance
} from "../src/lib/legal-acceptance.ts";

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

const policy =
  load("checkout-config.json").legalAcceptance;

const registry =
  load("legal/fingerprints.json");

const now = new Date("2027-06-01T10:00:00Z");

const documents = [
  "terms",
  "privacy",
  "cancellation"
];

const actions = {
  terms: "accept",
  privacy: "acknowledge",
  cancellation: "display"
};

function makeInput(language, source = registry) {
  return {
    language,
    entries: documents.map(documentId => ({
      ...source.documents[documentId][language],
      action: actions[documentId],
      confirmed: true
    }))
  };
}

function validate(
  input = makeInput("en"),
  options = {},
  source = registry,
  config = policy
) {
  return validateLegalAcceptance(
    config,
    source,
    input,
    { now, ...options }
  );
}

function publishedRegistry() {
  const source = structuredClone(registry);

  source.documentsApproved = true;

  for (const document of Object.values(source.documents)) {
    for (const record of Object.values(document)) {
      record.status = "published";
      record.published = true;
      record.effectiveDate = "2027-01-01";
    }
  }

  return source;
}

for (const language of ["en", "de"]) {

  test(`${language}: valid development preview`, () => {
    const result = validate(
      makeInput(language),
      { preview: true }
    );

    assert.equal(result.valid, true);
    assert.equal(result.status, "preview-only");
    assert.equal(result.entries.length, 3);
    assert.equal(result.canSubmit, false);
  });

  test(`${language}: drafts rejected outside preview`, () => {
    const result = validate(makeInput(language));

    assert.equal(result.valid, false);
    assert.equal(result.status, "invalid");
  });

  test(`${language}: published acceptance verified`, () => {
    const source = publishedRegistry();

    const result = validate(
      makeInput(language, source),
      {},
      source
    );

    assert.equal(result.valid, true);
    assert.equal(result.status, "verified");
    assert.equal(result.canSubmit, false);
  });

  for (const documentId of documents) {

    test(`${language}: missing ${documentId}`, () => {
      const input = makeInput(language);

      input.entries = input.entries.filter(
        entry => entry.documentId !== documentId
      );

      assert.equal(
        validate(input, { preview: true }).valid,
        false
      );
    });

    const invalidValues = [
      ["version", "0.9.0"],
      ["version", ""],
      ["contentHash", "invalid"],
      ["contentHash", "a".repeat(64)],
      ["effectiveDate", "2027-01-01"],
      ["confirmed", false],
      ["confirmed", "true"],
      ["confirmed", 1],
      ["action", "unknown"],
      ["language", language === "en" ? "de" : "en"]
    ];

    for (const [field, value] of invalidValues) {

      test(
        `${language}: ${documentId} rejects ${field}=${value}`,
        () => {
          const input = makeInput(language);

          const entry = input.entries.find(
            item => item.documentId === documentId
          );

          entry[field] = value;

          const result = validate(
            input,
            { preview: true }
          );

          assert.equal(result.valid, false);
          assert.equal(result.entries.length, 0);
          assert.equal(result.canSubmit, false);
        }
      );
    }
  }
}

test("Duplicate acceptance rejected", () => {
  const input = makeInput("en");

  input.entries.push(
    structuredClone(input.entries[0])
  );

  assert.equal(
    validate(input, { preview: true }).valid,
    false
  );
});

test("Unknown document rejected", () => {
  const input = makeInput("en");

  input.entries.push({
    documentId: "unknown"
  });

  assert.equal(
    validate(input, { preview: true }).valid,
    false
  );
});

test("Null acceptance input rejected", () => {
  assert.equal(validate(null).valid, false);
});

test("Unsupported language rejected", () => {
  const input = makeInput("en");
  input.language = "fr";

  assert.equal(validate(input).valid, false);
});

test("Invalid validation date rejected", () => {
  assert.equal(
    validate(makeInput("en"), {
      now: new Date("invalid")
    }).valid,
    false
  );
});

for (const date of [
  "2028-01-01",
  "2027-02-30",
  "invalid",
  null
]) {
  test(`Invalid effective date: ${date}`, () => {
    const source = publishedRegistry();

    source.documents.terms.en.effectiveDate = date;

    assert.equal(
      validate(
        makeInput("en", source),
        {},
        source
      ).valid,
      false
    );
  });
}

test("Missing publication approval rejected", () => {
  const source = publishedRegistry();
  source.documentsApproved = false;

  assert.equal(
    validate(makeInput("en", source), {}, source).valid,
    false
  );
});

test("Published document preview stays preview-only", () => {
  const source = publishedRegistry();

  const result = validate(
    makeInput("en", source),
    { preview: true },
    source
  );

  assert.equal(result.status, "preview-only");
  assert.equal(result.canSubmit, false);
});

const safeguards = [
  "required",
  "requirePublishedDocuments",
  "requireCurrentDocumentVersions",
  "recordDocumentContentHash",
  "serverValidationRequired",
  "serverTimestampRequired",
  "permanentRecordRequired"
];

for (const safeguard of safeguards) {
  test(`Disabled safeguard rejected: ${safeguard}`, () => {
    const config = structuredClone(policy);
    config[safeguard] = false;

    assert.equal(
      validate(
        makeInput("en"),
        { preview: true },
        registry,
        config
      ).valid,
      false
    );
  });
}

for (const safeguard of [
  "preselectedCheckboxesAllowed",
  "allowDraftAcceptanceForSubmission"
]) {
  test(`Unsafe policy rejected: ${safeguard}`, () => {
    const config = structuredClone(policy);
    config[safeguard] = true;

    assert.equal(
      validate(
        makeInput("en"),
        { preview: true },
        registry,
        config
      ).valid,
      false
    );
  });
}

test("Acceptance cannot authorize reservation or payment", () => {
  const source = publishedRegistry();
  const config = structuredClone(policy);

  config.submissionEnabled = true;

  const result = validate(
    makeInput("en", source),
    {},
    source,
    config
  );

  assert.equal(result.valid, true);
  assert.equal(result.canSubmit, false);
  assert.equal(result.canReserve, false);
  assert.equal(result.canPay, false);
  assert.equal(result.serverValidationRequired, true);
  assert.equal(result.serverTimestampRequired, true);
  assert.equal(result.permanentRecordRequired, true);
});

for (const [documentId, languages] of Object.entries(
  registry.documents
)) {
  for (const [language, record] of Object.entries(languages)) {

    test(`Source fingerprint: ${language}/${documentId}`, () => {

      const raw = readFileSync(
        new URL(
          `../src/data/legal/${language}/${documentId}.json`,
          import.meta.url
        )
      );

      const expected = createHash("sha256")
        .update(raw)
        .digest("hex");

      assert.equal(record.contentHash, expected);
    });
  }
}
