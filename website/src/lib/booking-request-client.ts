import type { BookingRequestInput } from "./booking-request";
import type { TransferBookingRequestInput } from "./transfer-booking-request";

export function createBookingRequestSender() {
  let lastAttempt: { signature: string; key: string } | undefined;

  return async (input: BookingRequestInput | TransferBookingRequestInput): Promise<string | null> => {
    const signature = JSON.stringify(input);
    if (lastAttempt?.signature !== signature) {
      lastAttempt = { signature, key: crypto.randomUUID() };
    }
    try {
      const response = await fetch("/api/booking-requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": lastAttempt.key
        },
        body: signature,
        signal: AbortSignal.timeout(15000)
      });
      const result = await response.json();
      return response.ok && result.status === "pending-approval"
        && typeof result.reference === "string" ? result.reference : null;
    } catch {
      return null;
    }
  };
}
