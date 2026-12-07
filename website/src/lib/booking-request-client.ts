import type { Language } from "../i18n/config";
import type { BookingRequestInput } from "./booking-request";
import type { TransferBookingRequestInput } from "./transfer-booking-request";

interface Attempt {
  key: string;
  pending?: Promise<string | null>;
}

export function createBookingRequestSender() {
  const attempts = new Map<string, Attempt>();

  async function submit(body: string, key: string): Promise<string | null> {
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
      return response.ok && result.status === "pending-approval"
        && typeof result.reference === "string" ? result.reference : null;
    } catch {
      return null;
    }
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
