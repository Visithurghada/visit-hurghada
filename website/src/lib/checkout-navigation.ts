import { renderCheckoutReview } from "./checkout-review";

import {
  getCheckoutQuotation,
  refreshCheckoutQuotation,
  CHECKOUT_QUOTATION_EVENT
} from "./checkout-quotation-browser";

import { readCheckoutSelection } from "./checkout-selection";

export function initializeCheckoutNavigation() {
  const de = window.location.pathname.startsWith("/de/");

  const t = (en: string, german: string) =>
    de ? german : en;

  const panels = [
    document.getElementById("checkout-details"),
    document.getElementById("checkout-payment"),
    document.getElementById("checkout-review")
  ];

  const steps = Array.from(
    document.querySelectorAll<HTMLElement>(
      ".checkout-steps .step"
    )
  );

  const paymentButton =
    document.querySelector<HTMLButtonElement>(
      "#continue-to-payment"
    );

  const reviewButton =
    document.querySelector<HTMLButtonElement>(
      "#continue-to-review"
    );

  if (
    panels.some(panel => !panel) ||
    !paymentButton ||
    !reviewButton
  ) return;

  const field = (id: string) =>
    document.getElementById(id) as
      HTMLInputElement | HTMLSelectElement |
      HTMLTextAreaElement | null;

  const value = (id: string) =>
    field(id)?.value.trim() || "";

  function hasSelection(): boolean {
    return readCheckoutSelection() !== null;
  }

  function validateDetails(): boolean {
    const firstName = value("customer-first-name");
    const lastName = value("customer-last-name");
    const email = value("customer-email");

    const phone = value("customer-phone")
      .replace(/[\s().-]/g, "");

    const hotel = value("pickup-hotel");
    const room = value("pickup-room");
    const country = value("customer-country");
    const requests = value("customer-special-requests");

    const validName = (name: string) =>
      name.length >= 1 &&
      name.length <= 100 &&
      /\p{L}/u.test(name) &&
      !/[\p{Cc}<>]/u.test(name);

    return (
      hasSelection() &&
      getCheckoutQuotation().canReview &&
      validName(firstName) &&
      validName(lastName) &&
      email.length <= 254 &&
      /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/u.test(email) &&
      /^\+[1-9]\d{6,14}$/.test(phone) &&
      Boolean(value("pickup-zone")) &&
      hotel.length > 0 &&
      hotel.length <= 200 &&
      !/[\p{Cc}<>]/u.test(hotel) &&
      room.length <= 30 &&
      !/[\p{Cc}<>]/u.test(room) &&
      country.length <= 100 &&
      requests.length <= 2000
    );
  }

  function selectedPayment(): string {
    return document.querySelector<HTMLInputElement>(
      'input[name="payment-preference"]:checked'
    )?.value || "";
  }

  function updateButtons() {
    paymentButton!.disabled = !validateDetails();

    reviewButton!.disabled =
      !validateDetails() ||
      !["online", "cash"].includes(
        selectedPayment()
      );
  }

  function showStage(index: number) {
    panels.forEach((panel, i) => {
      if (panel) panel.hidden = i !== index;
    });

    steps.forEach((step, i) => {
      step.classList.toggle("active", i === index);
      step.classList.toggle("completed", i < index);

      if (i === index) {
        step.setAttribute("aria-current", "step");
      } else {
        step.removeAttribute("aria-current");
      }

      const number = step.querySelector("span");

      if (number) {
        number.textContent =
          i < index ? "✓" : String(i + 1);
      }
    });

    updateButtons();

    const heading = panels[index]?.querySelector("h2");

    if (heading) {
      heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    }

    panels[index]?.scrollIntoView({
      behavior: window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches ? "auto" : "smooth",
      block: "start"
    });
  }

  panels[0]?.addEventListener("input", updateButtons);
  panels[0]?.addEventListener("change", updateButtons);
  panels[1]?.addEventListener("change", updateButtons);

  paymentButton.addEventListener("click", () => {
    refreshCheckoutQuotation();

    if (validateDetails()) showStage(1);
  });

  reviewButton.addEventListener("click", () => {
    refreshCheckoutQuotation();
    updateButtons();

    if (!reviewButton.disabled) {
      renderCheckoutReview();
      showStage(2);
    }
  });

  document.getElementById("back-to-details")
    ?.addEventListener("click", () => showStage(0));

  document.getElementById("back-to-payment")
    ?.addEventListener("click", () => showStage(1));

  window.addEventListener("pageshow", updateButtons);

  window.addEventListener(
    CHECKOUT_QUOTATION_EVENT,
    () => {
      updateButtons();

      if (panels[2] && !panels[2].hidden) {
        renderCheckoutReview();
      }
    }
  );

  updateButtons();
}
