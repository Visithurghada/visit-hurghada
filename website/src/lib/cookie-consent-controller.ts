import {
  CONSENT_STORAGE_KEY,
  createConsentRecord,
  evaluateConsent,
  parseConsent,
  defaultPreferences,
  hasConsent
} from "./cookie-consent";

import type {
  ConsentAction,
  ConsentCategory,
  ConsentPolicy,
  ConsentPreferences,
  ConsentResult
} from "./cookie-consent";

import privacy from "../data/privacy-config.json";

export const CONSENT_CHANGE_EVENT =
  "vh:consent-change";

export const CONSENT_SETTINGS_EVENT =
  "vh:consent-settings";

export interface BrowserConsentState {
  enabled: boolean;
  status: ConsentResult["status"];
  preferences: ConsentPreferences;
  requiresDecision: boolean;
  persistentStorageAvailable: boolean;
  expiresAt: string | null;
}

export function createBrowserConsentController(
  policy: ConsentPolicy,
  browser: Window
) {

  let result = evaluateConsent(null, policy);
  let persistentStorageAvailable = true;
  let initialized = false;
  let memoryOnly = false;
  let expiryTimer: number | undefined;

  function readStorage(): string | null {
    try {
      return browser.localStorage.getItem(
        CONSENT_STORAGE_KEY
      );
    } catch {
      persistentStorageAvailable = false;
      return null;
    }
  }

  function removeStorage(key: string): void {
    try {
      browser.localStorage.removeItem(key);
    } catch {
      persistentStorageAvailable = false;
    }
  }

  function writeStorage(value: string): boolean {
    try {
      browser.localStorage.setItem(
        CONSENT_STORAGE_KEY,
        value
      );

      persistentStorageAvailable = true;
      return true;
    } catch {
      persistentStorageAvailable = false;
      return false;
    }
  }

  function effectivePreferences(): ConsentPreferences {

    if (
      !policy.enabled ||
      result.status !== "valid"
    ) {
      return defaultPreferences();
    }

    return { ...result.preferences };
  }

  function snapshot(): BrowserConsentState {

    return {
      enabled: policy.enabled,
      status: result.status,
      preferences: effectivePreferences(),
      requiresDecision:
        policy.enabled && result.requiresDecision,
      persistentStorageAvailable,
      expiresAt: result.record?.expiresAt ?? null
    };
  }

  function notify(): void {

    browser.dispatchEvent(
      new CustomEvent(CONSENT_CHANGE_EVENT, {
        detail: snapshot()
      })
    );
  }

  function enforceOptionalStorage(): void {

    if (
      !hasConsent(
        "preferences",
        result.record,
        policy
      )
    ) {
      removeStorage("vh-currency");
    }
  }

  function scheduleExpiry(): void {

    if (expiryTimer !== undefined) {
      browser.clearTimeout(expiryTimer);
      expiryTimer = undefined;
    }

    if (
      !policy.enabled ||
      result.status !== "valid" ||
      !result.record
    ) {
      return;
    }

    const remaining =
      new Date(result.record.expiresAt).getTime() -
      Date.now();

    const delay = Math.min(
      Math.max(remaining, 0),
      2147483647
    );

    expiryTimer = browser.setTimeout(() => {
      refresh();
    }, delay);
  }

  function refresh(): BrowserConsentState {

    if (!policy.enabled) {

      result = evaluateConsent(null, policy);

    } else if (memoryOnly) {

      result = evaluateConsent(
        result.record,
        policy
      );

    } else {

      result = parseConsent(
        readStorage(),
        policy
      );
    }

    enforceOptionalStorage();
    scheduleExpiry();
    notify();

    return snapshot();
  }

  function save(
    action: ConsentAction,
    selection?: Partial<ConsentPreferences>
  ): BrowserConsentState {

    if (!policy.enabled) {
      return refresh();
    }

    const record = createConsentRecord(
      policy,
      action,
      selection
    );

    result = evaluateConsent(
      record,
      policy
    );

    memoryOnly = !writeStorage(
      JSON.stringify(record)
    );

    if (memoryOnly) {

      // Avoid retaining an older consent decision
      // when the new decision cannot be persisted.
      removeStorage(CONSENT_STORAGE_KEY);
    }

    enforceOptionalStorage();
    scheduleExpiry();
    notify();

    return snapshot();
  }

  function isAllowed(
    category: ConsentCategory
  ): boolean {

    return hasConsent(
      category,
      result.record,
      policy
    );
  }

  function handleStorage(event: StorageEvent): void {

    if (
      event.key === CONSENT_STORAGE_KEY ||
      event.key === null
    ) {
      memoryOnly = false;
      refresh();
    }
  }

  function handleFocus(): void {
    refresh();
  }

  function handleVisibility(): void {

    if (
      browser.document.visibilityState === "visible"
    ) {
      refresh();
    }
  }

  function initialize(): BrowserConsentState {

    if (!initialized) {

      browser.addEventListener(
        "storage",
        handleStorage
      );

      browser.addEventListener(
        "focus",
        handleFocus
      );

      browser.document.addEventListener(
        "visibilitychange",
        handleVisibility
      );

      initialized = true;
    }

    return refresh();
  }

  function openSettings(): void {

    if (!policy.enabled) {
      return;
    }

    browser.dispatchEvent(
      new CustomEvent(CONSENT_SETTINGS_EVENT)
    );
  }

  function destroy(): void {

    browser.removeEventListener(
      "storage",
      handleStorage
    );

    browser.removeEventListener(
      "focus",
      handleFocus
    );

    browser.document.removeEventListener(
      "visibilitychange",
      handleVisibility
    );

    if (expiryTimer !== undefined) {
      browser.clearTimeout(expiryTimer);
      expiryTimer = undefined;
    }

    initialized = false;
  }

  return {
    initialize,
    refresh,
    getState: snapshot,
    save,
    isAllowed,
    openSettings,
    destroy,

    acceptAll: () => save("accept-all"),

    rejectAll: () => save("reject-all"),

    withdrawAll: () => save("reject-all")
  };
}

export type BrowserConsentController =
  ReturnType<typeof createBrowserConsentController>;

let controller: BrowserConsentController | null = null;

export function getConsentController():
  BrowserConsentController {

  if (typeof window === "undefined") {
    throw new Error(
      "Consent controller requires a browser"
    );
  }

  if (!controller) {

    controller = createBrowserConsentController(
      {
        ...privacy.consent,
        enabled:
          privacy.consent.enabled ||
          (
            import.meta.env.DEV &&
            import.meta.env.PUBLIC_CONSENT_TEST === "true"
          )
      },
      window
    );

    controller.initialize();
  }

  return controller;
}
