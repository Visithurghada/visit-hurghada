import {
  createCheckoutQuotation,
  type CheckoutQuotation
} from "./checkout-quotation";

import {
  readCheckoutSelection
} from "./checkout-selection";

import type {
  CheckoutDependencies
} from "./booking-checkout";

import checkout from "../data/checkout-config.json";
import policies from "../data/booking-policies.json";
import tours from "../data/booking-config.json";
import pickup from "../data/pickup-config.json";
import extras from "../data/extras-config.json";
import promotions from "../data/promotions-config.json";

export const checkoutDependencies = {
  checkout,
  policies,
  tours,
  pickup,
  extras,
  promotions
} as unknown as CheckoutDependencies;

export const CHECKOUT_QUOTATION_EVENT =
  "vh:checkout-quotation-change";

let current: CheckoutQuotation | null = null;
let initialized = false;

export function refreshCheckoutQuotation():
  CheckoutQuotation {

  const selection = readCheckoutSelection();

  const zone = document.querySelector<HTMLSelectElement>(
    "#pickup-zone"
  );

  const currency =
    document.documentElement.dataset.currency ||
    selection?.currency ||
    "EUR";

  current = createCheckoutQuotation(
    checkoutDependencies,
    selection,
    zone?.value || null,
    currency
  );

  window.dispatchEvent(
    new CustomEvent(CHECKOUT_QUOTATION_EVENT)
  );

  return current;
}

export function getCheckoutQuotation():
  CheckoutQuotation {

  return current ?? refreshCheckoutQuotation();
}

export function initializeCheckoutQuotation() {

  if (initialized) return;

  initialized = true;

  document.getElementById("pickup-zone")
    ?.addEventListener(
      "change",
      refreshCheckoutQuotation
    );

  const observer = new MutationObserver(
    refreshCheckoutQuotation
  );

  observer.observe(
    document.documentElement,
    {
      attributes: true,
      attributeFilter: ["data-currency"]
    }
  );

  window.addEventListener(
    "pageshow",
    refreshCheckoutQuotation
  );

  refreshCheckoutQuotation();
}
