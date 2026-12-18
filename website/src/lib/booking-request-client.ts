import type { Language } from "../i18n/config";
import type { BookingRequestInput } from "./booking-request";
import type { TransferBookingRequestInput } from "./transfer-booking-request";

interface Attempt {
  key: string;
  pending?: Promise<SubmissionResult>;
}

type SubmissionResult =
  | { status: "received"; reference: string }
  | { status: "quote-changed" | "unavailable" };

export function createBookingRequestSender() {
  const attempts = new Map<string, Attempt>();

  async function submit(body: string, key: string): Promise<SubmissionResult> {
    try {
      const response = await fetch("/api/booking-requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": key
        },
        body,
        signal: AbortSignal.timeout(15000)
      });
      const result = await response.json();
      if (response.ok && result.status === "pending-approval" && typeof result.reference === "string") {
        return { status: "received", reference: result.reference };
      }
      if (response.status === 409 && result.status === "quote-changed") return { status: "quote-changed" };
    } catch { /* A retry keeps the original idempotency key. */ }
    return { status: "unavailable" };
  }

  return (input: BookingRequestInput | TransferBookingRequestInput) => {
    const body = JSON.stringify(input);
    let attempt = attempts.get(body);
    if (!attempt) {
      attempt = { key: crypto.randomUUID() };
      attempts.set(body, attempt);
    }
    const current = attempt;
    current.pending ??= submit(body, current.key).finally(() => {
      current.pending = undefined;
    });
    return current.pending;
  };
}

export function getBookingRequestReceipt(language: Language, reference: string) {
  return language === "de"
    ? `Anfrage erhalten. Referenz ${reference}. Unser Team prüft die Verfügbarkeit. Jetzt ist keine Zahlung erforderlich.`
    : `Request received. Reference ${reference}. Our team will check availability. No payment is due now.`;
}

export function getBookingRequestPriceChanged(language: Language) {
  return language === "de"
    ? "Der geprüfte Preis hat sich geändert. Lade die Buchungsseite neu und prüfe den aktuellen Preis, bevor du deine Anfrage sendest."
    : "The reviewed price has changed. Reload this page to review the current price before sending your request.";
}
