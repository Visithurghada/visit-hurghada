import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

const source = fs.readFileSync(
  new URL(
    "../src/lib/cookie-consent-controller.ts",
    import.meta.url
  ),
  "utf8"
);

const engineURL = new URL(
  "../src/lib/cookie-consent.ts",
  import.meta.url
).href;

const privacy = JSON.parse(
  fs.readFileSync(
    new URL(
      "../src/data/privacy-config.json",
      import.meta.url
    ),
    "utf8"
  )
);

const prepared = source
  .replaceAll(
    '"./cookie-consent"',
    JSON.stringify(engineURL)
  )
  .replace(
    'import privacy from "../data/privacy-config.json";',
    `const privacy = ${JSON.stringify(privacy)};`
  );

const compiled = ts.transpileModule(prepared, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext
  }
}).outputText;

const {
  createBrowserConsentController,
  CONSENT_CHANGE_EVENT,
  CONSENT_SETTINGS_EVENT
} = await import(
  "data:text/javascript;base64," +
  Buffer.from(compiled).toString("base64")
);

const enabledPolicy = {
  ...privacy.consent,
  enabled: true
};

function setup(t, policy = enabledPolicy) {

  const storage = new Map();
  const browser = new EventTarget();

  browser.document = new EventTarget();
  browser.document.visibilityState = "visible";

  browser.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key)
  };

  browser.setTimeout = setTimeout;
  browser.clearTimeout = clearTimeout;

  const controller =
    createBrowserConsentController(policy, browser);

  t.after(() => controller.destroy());

  controller.initialize();

  return { controller, browser, storage };
}

test("Initial consent decision required", t => {
  const { controller } = setup(t);

  assert.equal(
    controller.getState().requiresDecision,
    true
  );
});

test("Optional categories blocked by default", t => {
  const { controller } = setup(t);

  for (const category of [
    "preferences", "marketing", "externalMedia"
  ]) {
    assert.equal(
      controller.isAllowed(category),
      false
    );
  }
});

test("Accept all authorization", t => {
  const { controller } = setup(t);

  controller.acceptAll();

  for (const category of [
    "preferences", "marketing", "externalMedia"
  ]) {
    assert.equal(
      controller.isAllowed(category),
      true
    );
  }
});

test("Consent persistence", t => {
  const { controller, storage } = setup(t);

  controller.acceptAll();

  assert.ok(storage.has("vh-consent"));
});

test("Authorized currency storage retained", t => {
  const { controller, storage } = setup(t);

  controller.acceptAll();
  storage.set("vh-currency", "USD");

  controller.save("custom", {
    preferences: true
  });

  assert.equal(storage.get("vh-currency"), "USD");
});

test("Granular authorization", t => {
  const { controller } = setup(t);

  controller.save("custom", {
    preferences: true,
    marketing: false,
    externalMedia: true
  });

  assert.equal(controller.isAllowed("preferences"), true);
  assert.equal(controller.isAllowed("marketing"), false);
  assert.equal(controller.isAllowed("externalMedia"), true);
});

test("Revoked currency storage removed", t => {
  const { controller, storage } = setup(t);

  controller.acceptAll();
  storage.set("vh-currency", "USD");

  controller.withdrawAll();

  assert.equal(storage.has("vh-currency"), false);
});

test("Essential checkout storage preserved", t => {
  const { controller, storage } = setup(t);

  storage.set("vh-checkout-selection", "test");

  controller.rejectAll();

  assert.equal(controller.isAllowed("necessary"), true);
  assert.equal(
    storage.get("vh-checkout-selection"),
    "test"
  );
});

test("Rejection decision restored", t => {
  const { controller } = setup(t);

  controller.rejectAll();
  controller.refresh();

  assert.equal(
    controller.getState().requiresDecision,
    false
  );
});

test("Settings event dispatched", t => {
  const { controller, browser } = setup(t);

  let opened = 0;

  browser.addEventListener(
    CONSENT_SETTINGS_EVENT,
    () => opened++
  );

  controller.openSettings();

  assert.equal(opened, 1);
});

test("Consent change notifications", t => {
  const { controller, browser } = setup(t);

  let changes = 0;

  browser.addEventListener(
    CONSENT_CHANGE_EVENT,
    () => changes++
  );

  controller.acceptAll();

  assert.ok(changes > 0);
});

test("Corrupted storage fails closed", t => {
  const { controller, storage } = setup(t);

  controller.acceptAll();

  storage.set("vh-consent", "{invalid-json");

  controller.refresh();

  assert.equal(controller.isAllowed("marketing"), false);
});

test("Cross-tab consent invalidation", t => {
  const { controller, browser, storage } = setup(t);

  controller.acceptAll();
  storage.delete("vh-consent");

  const event = new Event("storage");

  Object.defineProperty(event, "key", {
    value: "vh-consent"
  });

  browser.dispatchEvent(event);

  assert.equal(controller.isAllowed("marketing"), false);
});

test("Production activation safeguards", t => {
  const { controller } = setup(t, privacy.consent);

  controller.acceptAll();

  assert.equal(controller.getState().enabled, false);
  assert.equal(controller.isAllowed("marketing"), false);
});

test("Storage write failure uses memory fallback", t => {
  const { controller, browser } = setup(t);

  browser.localStorage.setItem = () => {
    throw new Error("Storage unavailable");
  };

  controller.acceptAll();

  assert.equal(
    controller.getState().persistentStorageAvailable,
    false
  );

  assert.equal(controller.isAllowed("preferences"), true);

  controller.refresh();

  assert.equal(controller.isAllowed("preferences"), true);
});

test("Storage read failure blocks optional permissions", t => {
  const { controller, browser } = setup(t);

  browser.localStorage.getItem = () => {
    throw new Error("Storage unavailable");
  };

  controller.refresh();

  assert.equal(controller.isAllowed("marketing"), false);

  assert.equal(
    controller.getState().persistentStorageAvailable,
    false
  );
});

test("Expired consent is rejected", t => {
  const { controller, storage } = setup(t);

  storage.set("vh-consent", JSON.stringify({
    schemaVersion: 1,
    policyVersion: enabledPolicy.version,
    action: "accept-all",
    createdAt: "2020-01-01T00:00:00.000Z",
    expiresAt: "2021-01-01T00:00:00.000Z",
    preferences: {
      necessary: true,
      preferences: true,
      marketing: true,
      externalMedia: true
    }
  }));

  controller.refresh();

  assert.equal(controller.getState().status, "expired");
  assert.equal(controller.isAllowed("marketing"), false);
  assert.equal(controller.getState().requiresDecision, true);
});
