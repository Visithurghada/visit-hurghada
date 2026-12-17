import { normalizeRequiredBookingContact } from "./booking-draft";
import { createBookingRequestSender, getBookingRequestPriceChanged, getBookingRequestReceipt } from "./booking-request-client";
import type { ReviewedBookingPrice } from "./booking-request";
import type { TransferBookingRequestInput } from "./transfer-booking-request";
import type { TransferSelection } from "./private-transfers";

export function initializeTransferRequest() {
  const panel = document.querySelector<HTMLElement>("[data-transfer-request]");
  const button = panel?.querySelector<HTMLButtonElement>("#validate-booking-request");
  if (!panel || !button) return null;

  const legal = panel.querySelector<HTMLElement>("#checkout-legal");
  const terms = panel.querySelector<HTMLInputElement>("#checkout-terms-accepted");
  const privacy = panel.querySelector<HTMLInputElement>("#checkout-privacy-acknowledged");
  const message = panel.querySelector<HTMLElement>("#checkout-legal-validation");
  if (!legal || !terms || !privacy || !message || legal.dataset.submissionEnabled !== "true") return null;

  const lang = document.documentElement.lang === "de" ? "de" : "en";
  const send = createBookingRequestSender();
  const field = (id: string) => panel.querySelector<HTMLInputElement>(`#${id}`);
  const value = (id: string) => field(id)?.value ?? "";
  const readCustomer = () => normalizeRequiredBookingContact({
    firstName: value("customer-first-name"),
    lastName: value("customer-last-name"),
    email: value("customer-email"),
    phone: value("customer-phone")
  });
  let quoted: { transfer: TransferSelection; reviewedPrice: ReviewedBookingPrice } | null = null;
  let busy = false;
  let sent = false;
  let needsRefresh = false;
  const payment = () => panel.querySelector<HTMLInputElement>('input[name="payment-preference"]:checked')?.value;

  function updateButton() {
    button!.disabled = !quoted || busy || sent || needsRefresh || !terms!.checked || !privacy!.checked
      || !payment() || !readCustomer() || [...panel!.querySelectorAll<HTMLInputElement>("input")].some(input => !input.validity.valid);
  }

  panel.addEventListener("input", updateButton);
  panel.addEventListener("change", updateButton);
  button.addEventListener("click", async () => {
    const choice = payment();
    const customer = readCustomer();
    if (!quoted || !customer || button.disabled || (choice !== "online" && choice !== "cash")) return;
    const metadata = JSON.parse(legal.dataset.legalMetadata ?? "[]") as TransferBookingRequestInput["legal"]["entries"];

    busy = true;
    updateButton();
    const submission = await send({
      ...quoted,
      currency: quoted.reviewedPrice.currency,
      product: "transfer",
      language: lang,
      paymentPreference: choice,
      customer,
      legal: {
        language: lang,
        entries: metadata.map(entry => ({
          ...entry,
          confirmed: entry.documentId === "terms" ? terms.checked
            : entry.documentId === "privacy" ? privacy.checked
              : Boolean(panel.querySelector("#checkout-cancellation-summary")?.getClientRects().length)
        }))
      }
    });

    busy = false;
    sent = submission.status === "received";
    needsRefresh = submission.status === "quote-changed";
    message.textContent = submission.status === "received"
      ? getBookingRequestReceipt(lang, submission.reference)
      : needsRefresh ? getBookingRequestPriceChanged(lang)
        : lang === "de" ? "Der Eingang konnte nicht bestätigt werden." : "We could not confirm receipt. Try again.";
    message.dataset.state = sent ? "success" : "error";
    updateButton();
  });

  return (transfer?: TransferSelection, reviewedPrice?: ReviewedBookingPrice) => {
    quoted = transfer && reviewedPrice ? { transfer, reviewedPrice } : null;
    panel.hidden = !quoted;
    sent = false;
    terms.checked = false;
    privacy.checked = false;
    if (!needsRefresh) message.textContent = "";
    updateButton();
  };
}
