import { normalizeRequiredBookingContact } from "./booking-draft";
import { createBookingRequestSender } from "./booking-request-client";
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
  let quoted: { transfer: TransferSelection; currency: string } | null = null;
  let busy = false;
  let sent = false;
  const payment = () => panel.querySelector<HTMLInputElement>('input[name="payment-preference"]:checked')?.value;

  function updateButton() {
    button!.disabled = !quoted || busy || sent || !terms!.checked || !privacy!.checked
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
    const reference = await send({
      ...quoted,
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
    sent = Boolean(reference);
    message.textContent = reference
      ? lang === "de"
        ? `Anfrage erhalten. Referenz ${reference}. Unser Team prüft die Verfügbarkeit. Jetzt ist keine Zahlung erforderlich.`
        : `Request received. Reference ${reference}. Our team will check availability. No payment is due now.`
      : lang === "de" ? "Der Eingang konnte nicht bestätigt werden." : "We could not confirm receipt. Try again.";
    message.dataset.state = reference ? "success" : "error";
    updateButton();
  });

  return (transfer?: TransferSelection, currency?: string) => {
    quoted = transfer && currency ? { transfer, currency } : null;
    panel.hidden = !quoted;
    sent = false;
    terms.checked = false;
    privacy.checked = false;
    message.textContent = "";
    updateButton();
  };
}
