import {
  requiresParticipantAges
} from "./checkout-participant-ages-browser";

import {
  getReviewedExperiencePrice,
  validateBookingRequest,
  type BookingRequestDependencies,
  type BookingRequestInput
} from "./booking-request";

import {
  checkoutDependencies,
  getCheckoutQuotation,
  refreshCheckoutQuotation,
  CHECKOUT_QUOTATION_EVENT
} from "./checkout-quotation-browser";

import {
  getIndicativePricing
} from "./checkout-indicative-pricing";

import { createBookingRequestSender, getBookingRequestReceipt } from "./booking-request-client";

import checkout from "../data/checkout-config.json";
import fingerprints from "../data/legal/fingerprints.json";

export function initializeCheckoutRequest() {

  const legal = document.getElementById(
    "checkout-legal"
  );

  const review = document.getElementById(
    "checkout-review"
  );

  const message = document.getElementById(
    "checkout-legal-validation"
  );

  const button = document.querySelector<HTMLButtonElement>(
    "#validate-booking-request"
  );

  const terms = document.querySelector<HTMLInputElement>(
    "#checkout-terms-accepted"
  );

  const privacy = document.querySelector<HTMLInputElement>(
    "#checkout-privacy-acknowledged"
  );

  if (
    !legal || !review || !message ||
    !button || !terms || !privacy
  ) return;

  const preview = import.meta.env.DEV && legal.dataset.preview === "true";
  const submissionEnabled = legal.dataset.submissionEnabled === "true";
  if ((!preview && !submissionEnabled) || legal.dataset.available !== "true") return;

  let busy = false;
  let sent = false;
  let needsRefresh = false;
  const send = createBookingRequestSender();

  const lang = document.documentElement.lang === "de"
    ? "de"
    : "en";

  const t = (en: string, de: string) =>
    lang === "de" ? de : en;

  const dependencies = {
    draft: checkoutDependencies,
    legalPolicy: checkout.legalAcceptance,
    fingerprints
  } as unknown as BookingRequestDependencies;

  const value = (id: string) =>
    (
      document.getElementById(id) as
        HTMLInputElement |
        HTMLSelectElement |
        HTMLTextAreaElement |
        null
    )?.value.trim() || "";

  function updateButton() {

    button!.disabled =
      busy || sent || needsRefresh ||
      !terms!.checked ||
      !privacy!.checked ||
      !getCheckoutQuotation().canReview ||
      review!.hidden;
  }

  function clearValidation() {

    if (!needsRefresh) {
      message!.textContent = "";
      message!.removeAttribute("data-state");
    }

    updateButton();
  }

  function resetAcceptance() {

    sent = false;
    terms!.checked = false;
    privacy!.checked = false;

    clearValidation();
  }

  function showMessage(
    text: string,
    state: "success" | "error"
  ) {

    message!.textContent = text;
    message!.dataset.state = state;
  }

  function quotationSignature() {

    const quote = getCheckoutQuotation();

    return JSON.stringify({
      status: quote.status,
      input: quote.input,
      breakdown: quote.result?.breakdown,
      convertedTotal: quote.result?.convertedTotal,
      exchangeRate: quote.result?.exchangeRate,

      indicativePricing:
        import.meta.env.DEV
          ? getIndicativePricing(quote)
          : null
    });
  }

  let previousSignature = quotationSignature();

  window.addEventListener(
    CHECKOUT_QUOTATION_EVENT,
    () => {

      const next = quotationSignature();

      if (next !== previousSignature) {

        previousSignature = next;
        resetAcceptance();

      } else {
        updateButton();
      }
    }
  );

  for (const id of [
    "checkout-details",
    "checkout-payment"
  ]) {

    const panel = document.getElementById(id);

    panel?.addEventListener(
      "input",
      resetAcceptance
    );

    panel?.addEventListener(
      "change",
      resetAcceptance
    );
  }

  terms.addEventListener(
    "change",
    clearValidation
  );

  privacy.addEventListener(
    "change",
    clearValidation
  );

  const observer = new MutationObserver(() => {

    if (review.hidden) {
      resetAcceptance();
    } else {
      updateButton();
    }
  });

  observer.observe(review, {
    attributes: true,
    attributeFilter: ["hidden"]
  });

  window.addEventListener(
    "pageshow",
    resetAcceptance
  );

  button.addEventListener("click", async () => {
    if (busy || sent || needsRefresh) return;

    const quote = refreshCheckoutQuotation();

    if (
      !quote.input ||
      !quote.canReview ||
      !terms.checked ||
      !privacy.checked ||
      review.hidden
    ) {

      showMessage(t(
        "Please review your booking details and complete both legal confirmations.",
        "Bitte überprüfe deine Buchungsdaten und bestätige beide rechtlichen Hinweise."
      ), "error");

      return;
    }

    const payment =
      document.querySelector<HTMLInputElement>(
        'input[name="payment-preference"]:checked'
      )?.value;

    if (payment !== "online" && payment !== "cash") {

      showMessage(t(
        "Please select a payment method.",
        "Bitte wähle eine Zahlungsmethode."
      ), "error");

      return;
    }

    try {

      const metadata = JSON.parse(
        legal.dataset.legalMetadata || "[]"
      );

      if (!Array.isArray(metadata)) {
        throw new Error("Invalid legal metadata");
      }

      const cancellation =
        document.getElementById(
          "checkout-cancellation-summary"
        );

      const cancellationDisplayed =
        Boolean(
          cancellation &&
          cancellation.getClientRects().length > 0 &&
          !review.hidden
        );

      const input: BookingRequestInput = {
        reviewedPrice: getReviewedExperiencePrice(quote.result) ?? null,

        draft: {

          experience: quote.input,

          customer: {
            firstName: value("customer-first-name"),
            lastName: value("customer-last-name"),
            email: value("customer-email"),
            phone: value("customer-phone"),
            country: value("customer-country"),
            specialRequests: value(
              "customer-special-requests"
            )
          },

          accommodation: {
            hotelName: value("pickup-hotel"),
            roomNumber: value("pickup-room")
          },

          paymentPreference: payment,
          language: lang,

          termsAccepted: terms.checked,
          privacyAcknowledged: privacy.checked
        },

        legal: {

          language: lang,

          entries: metadata.map(item => ({
            documentId: item.documentId,
            language: item.language,
            version: item.version,
            effectiveDate: item.effectiveDate,
            contentHash: item.contentHash,
            action: item.action,

            confirmed:
              item.documentId === "terms"
                ? terms.checked
                : item.documentId === "privacy"
                  ? privacy.checked
                  : item.documentId === "cancellation"
                    ? cancellationDisplayed
                    : false
          }))
        }
      };

      if (submissionEnabled) {
        busy = true;
        updateButton();

        const submission = await send(input);
        if (submission.status === "quote-changed") {
          needsRefresh = true;
          resetAcceptance();
          showMessage(t(
            "The reviewed price has changed. Reload checkout to review the current price before sending your request.",
            "Der geprüfte Preis hat sich geändert. Lade die Buchungsseite neu und prüfe den aktuellen Preis, bevor du deine Anfrage sendest."
          ), "error");
          return;
        }
        if (submission.status !== "received") {
          showMessage(t(
            "We could not confirm receipt. Check your details and try again.",
            "Der Eingang konnte nicht bestätigt werden. Bitte prüfe deine Angaben und versuche es erneut."
          ), "error");
          return;
        }

        sent = true;
        showMessage(getBookingRequestReceipt(lang, submission.reference), "success");
        return;
      }

      const result = validateBookingRequest(
        dependencies,
        input,
        {
          preview: true,

          previewAgePricing:
            import.meta.env.DEV &&
            requiresParticipantAges(quote.input.tourId) &&
            checkout.checkoutEnabled === false,

          now: new Date()
        }
      );

      if (!result.valid) {

        showMessage(t(
          "Validation failed. Please check your booking details and legal confirmations.",
          "Die Validierung ist fehlgeschlagen. Bitte überprüfe deine Buchungsdaten und rechtlichen Bestätigungen."
        ), "error");

        return;
      }

      showMessage(
        result.status === "inquiry-preview"
          ? t(
              "Inquiry preview validated. An individual quotation is required. Nothing has been submitted.",
              "Anfragevorschau erfolgreich geprüft. Ein individuelles Angebot ist erforderlich. Es wurden keine Daten übermittelt."
            )
          : t(
              "Booking preview validated successfully. No reservation has been created and no payment has been collected.",
              "Buchungsvorschau erfolgreich geprüft. Es wurde keine Reservierung erstellt und keine Zahlung eingezogen."
            ),
        "success"
      );

    } catch {

      showMessage(submissionEnabled
        ? t(
            "We could not confirm receipt. You can try again.",
            "Der Eingang konnte nicht bestätigt werden. Du kannst es erneut versuchen."
          )
        : t(
            "The booking preview could not be validated. Please review your details.",
            "Die Buchungsvorschau konnte nicht geprüft werden. Bitte überprüfe deine Angaben."
          ), "error");
    } finally {
      busy = false;
      updateButton();
    }
  });

  resetAcceptance();
}
