import test from "node:test";
import assert from "node:assert/strict";

import {
  authorizeExternalService,
  evaluateExternalServices
} from "../src/lib/external-service-consent.ts";

const services = [
  ["metaPixel", "marketing"],
  ["googleAds", "marketing"],
  ["googleMaps", "externalMedia"]
];

function makePolicy(enabled = true) {
  return {
    productionActivationApproved: true,
    services: Object.fromEntries(
      services.map(([id, category]) => [
        id,
        {
          category,
          enabled,
          consentRequired: true,
          storageInventoryVerified: true
        }
      ])
    )
  };
}

const acceptAll = {
  isAllowed: () => true
};

const rejectAll = {
  isAllowed: () => false
};

for (const [service, category] of services) {

  test(`${service}: valid authorization`, () => {
    const result = authorizeExternalService(
      service, makePolicy(), acceptAll
    );

    assert.equal(result.allowed, true);
    assert.equal(result.reason, "authorized");
    assert.equal(result.category, category);
  });

  test(`${service}: disabled service`, () => {
    const result = authorizeExternalService(
      service, makePolicy(false), acceptAll
    );

    assert.equal(result.allowed, false);
    assert.equal(result.reason, "service-disabled");
  });

  test(`${service}: consent rejected`, () => {
    const result = authorizeExternalService(
      service, makePolicy(), rejectAll
    );

    assert.equal(result.allowed, false);
    assert.equal(result.reason, "consent-required");
  });

  test(`${service}: production approval missing`, () => {
    const policy = makePolicy();
    policy.productionActivationApproved = false;

    const result = authorizeExternalService(
      service, policy, acceptAll
    );

    assert.equal(result.allowed, false);
    assert.equal(
      result.reason,
      "activation-not-approved"
    );
  });

  test(`${service}: inventory not verified`, () => {
    const policy = makePolicy();
    policy.services[service].storageInventoryVerified = false;

    const result = authorizeExternalService(
      service, policy, acceptAll
    );

    assert.equal(result.allowed, false);
    assert.equal(
      result.reason,
      "storage-inventory-unverified"
    );
  });

  test(`${service}: consent bypass rejected`, () => {
    const policy = makePolicy();
    policy.services[service].consentRequired = false;

    assert.equal(
      authorizeExternalService(
        service, policy, acceptAll
      ).reason,
      "invalid-configuration"
    );
  });

  test(`${service}: incorrect category rejected`, () => {
    const policy = makePolicy();

    policy.services[service].category =
      category === "marketing"
        ? "externalMedia"
        : "marketing";

    assert.equal(
      authorizeExternalService(
        service, policy, acceptAll
      ).allowed,
      false
    );
  });

  test(`${service}: missing configuration`, () => {
    const policy = makePolicy();
    delete policy.services[service];

    assert.equal(
      authorizeExternalService(
        service, policy, acceptAll
      ).allowed,
      false
    );
  });

  test(`${service}: consent controller failure`, () => {
    const result = authorizeExternalService(
      service,
      makePolicy(),
      {
        isAllowed() {
          throw new Error("Controller unavailable");
        }
      }
    );

    assert.equal(result.allowed, false);
    assert.equal(
      result.reason,
      "consent-check-failed"
    );
  });

  test(`${service}: non-boolean consent rejected`, () => {
    assert.equal(
      authorizeExternalService(
        service,
        makePolicy(),
        { isAllowed: () => "true" }
      ).allowed,
      false
    );
  });
}

for (const unknown of [
  "googleAnalytics",
  "whatsapp",
  "hostingerReach",
  "transactionalEmail",
  "unknown",
  "",
  "__proto__",
  "constructor",
  "toString"
]) {
  test(`Unknown service blocked: ${unknown}`, () => {
    const result = authorizeExternalService(
      unknown, makePolicy(), acceptAll
    );

    assert.equal(result.allowed, false);
    assert.equal(result.reason, "unknown-service");
  });
}

test("Marketing-only consent", () => {
  const results = evaluateExternalServices(
    makePolicy(),
    { isAllowed: category => category === "marketing" }
  );

  assert.equal(results.metaPixel.allowed, true);
  assert.equal(results.googleAds.allowed, true);
  assert.equal(results.googleMaps.allowed, false);
});

test("External media-only consent", () => {
  const results = evaluateExternalServices(
    makePolicy(),
    { isAllowed: category => category === "externalMedia" }
  );

  assert.equal(results.metaPixel.allowed, false);
  assert.equal(results.googleAds.allowed, false);
  assert.equal(results.googleMaps.allowed, true);
});

test("All disabled services remain blocked", () => {
  const results = evaluateExternalServices(
    makePolicy(false), acceptAll
  );

  assert.ok(
    Object.values(results).every(
      result => result.allowed === false
    )
  );
});

test("Consent withdrawal blocks subsequent authorization", () => {
  let allowed = true;

  const authority = {
    isAllowed: () => allowed
  };

  const policy = makePolicy();

  assert.equal(
    authorizeExternalService(
      "metaPixel", policy, authority
    ).allowed,
    true
  );

  allowed = false;

  assert.equal(
    authorizeExternalService(
      "metaPixel", policy, authority
    ).allowed,
    false
  );
});
