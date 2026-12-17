export type ManualPaymentScope = "rehearsal" | "external";

export function manualPaymentScope(): ManualPaymentScope | null {
  const { BOOKING_DB_HOST: host, BOOKING_DB_NAME: database } = process.env;
  const staging = process.env.VH_PRIVATE_STAGING === "1";
  const rehearsal = process.env.BOOKING_MANUAL_PAYMENT_REHEARSAL === "1";
  if (process.env.BOOKING_MANUAL_PAYMENTS_ENABLED === "1") {
    return staging || database === "booking_preview" || rehearsal || process.env.BOOKING_SYNTHETIC_PAYMENTS_ENABLED === "1"
      ? null : "external";
  }
  if (rehearsal && ((host === "127.0.0.1" && database === "booking_ci") ||
    (staging && database === "booking_preview" && (host === "database" || host === "127.0.0.1")))) return "rehearsal";
  return null;
}

export function manualPaymentWritesAllowed(scope: ManualPaymentScope | null) {
  return scope === "rehearsal" || (scope === "external" && process.env.BOOKING_MANUAL_PAYMENTS_READ_ONLY !== "1");
}

export const flexibleTermsEnabled = () =>
  manualPaymentScope() === "external" && process.env.BOOKING_FLEXIBLE_PAYMENT_TERMS === "1";
