import { readCheckoutSelection } from "./checkout-selection";

import {
  getSupportedCurrencies,
  getSelectedCurrency
} from "./currency";

import {
  getConsentController,
  CONSENT_CHANGE_EVENT
} from "./cookie-consent-controller";

import {
  CURRENCY_STORAGE_KEY,
  createCurrencyPreference,
  readCurrencyPreference
} from "./currency-preferences";

import settings from "../data/platform-settings.json";

let initialized = false;
let currentCurrency = settings.currency.default;
let manuallySelected = false;

function supportedCodes(): string[] {

  return getSupportedCurrencies().map(
    currency => currency.code
  );
}

function removeStoredCurrency(): void {

  try {
    window.localStorage.removeItem(
      CURRENCY_STORAGE_KEY
    );
  } catch {}
}

function publishCurrency(currency: string): void {

  currentCurrency = currency;

  document.documentElement.dataset.currency =
    currency;

  window.dispatchEvent(
    new CustomEvent("vh:currency-change", {
      detail: { currency }
    })
  );
}

function restoreStoredCurrency(): string | null {

  const consent = getConsentController();

  if (!consent.isAllowed("preferences")) {
    removeStoredCurrency();
    return null;
  }

  try {

    const record = readCurrencyPreference(
      window.localStorage.getItem(
        CURRENCY_STORAGE_KEY
      ),
      supportedCodes(),
      true,
      consent.getState().expiresAt
    );

    if (!record) {
      removeStoredCurrency();
      return null;
    }

    return record.currency;

  } catch {
    return null;
  }
}

function persistCurrency(): void {

  const consent = getConsentController();

  if (!consent.isAllowed("preferences")) {
    removeStoredCurrency();
    return;
  }

  const expiresAt = consent.getState().expiresAt;

  if (!expiresAt) {
    return;
  }

  try {

    const record = createCurrencyPreference(
      currentCurrency,
      supportedCodes(),
      expiresAt
    );

    window.localStorage.setItem(
      CURRENCY_STORAGE_KEY,
      JSON.stringify(record)
    );

  } catch {}
}

function restoreCheckoutCurrency(): string | null {

  if (
    !/^\/(?:en|de)\/checkout\/?$/.test(
      window.location.pathname
    )
  ) {
    return null;
  }

  const selection = readCheckoutSelection();

  if (
    selection &&
    supportedCodes().includes(selection.currency)
  ) {
    return selection.currency;
  }

  return null;
}

export function initializeCurrency(): string {

  if (initialized) {
    return currentCurrency;
  }

  const consent = getConsentController();

  initialized = true;

  currentCurrency =
    restoreCheckoutCurrency() ??
    restoreStoredCurrency() ??
    getSelectedCurrency();

  publishCurrency(currentCurrency);

  let previouslyAllowed =
    consent.isAllowed("preferences");

  window.addEventListener(
    CONSENT_CHANGE_EVENT,
    () => {

      const allowed =
        consent.isAllowed("preferences");

      if (!allowed) {

        removeStoredCurrency();

      } else if (!previouslyAllowed) {

        if (manuallySelected) {
          persistCurrency();
        } else {

          const restored = restoreStoredCurrency();

          if (restored) {
            publishCurrency(restored);
          }
        }

      } else {

        restoreStoredCurrency();
      }

      previouslyAllowed = allowed;
    }
  );

  window.addEventListener(
    "storage",
    event => {

      if (
        event.key === CURRENCY_STORAGE_KEY ||
        event.key === null
      ) {

        const restored = restoreStoredCurrency();

        if (restored) {
          publishCurrency(restored);
        }
      }
    }
  );

  return currentCurrency;
}

export function setSelectedCurrency(
  currency: string
): boolean {

  initializeCurrency();

  if (!supportedCodes().includes(currency)) {
    return false;
  }

  manuallySelected = true;

  publishCurrency(currency);
  persistCurrency();

  return true;
}
