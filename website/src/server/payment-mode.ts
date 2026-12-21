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

export function hostingerPaymentRehearsalEnabled() {
  const { VH_HOSTINGER_BOOKING_RUNTIME: origin, VH_HOSTINGER_PAYMENT_REHEARSAL: enabled,
    BOOKING_DB_HOST: host, BOOKING_DB_NAME: database } = process.env;
  return !!origin && enabled === "1" && host === "127.0.0.1" && /^(u\d+_)?vhbookingpay$/.test(database ?? "");
}

export const flexibleTermsEnabled = () => hostingerPaymentRehearsalEnabled() ||
  (manualPaymentScope() === "external" && process.env.BOOKING_FLEXIBLE_PAYMENT_TERMS === "1");

export const flexiblePaymentWritesAllowed = () => flexibleTermsEnabled() &&
  (hostingerPaymentRehearsalEnabled() || manualPaymentWritesAllowed("external"));

export function syntheticPaymentRehearsalBooking(key: unknown, payload: unknown) {
  if (!Buffer.isBuffer(key)) return false;
  const id = key.toString("utf8");
  let booking: any;
  try { booking = typeof payload === "string" ? JSON.parse(payload) : payload; } catch { return false; }
  if (booking?.draft?.customer?.email !== "guest@example.test" ||
      booking.notification?.recipient !== "guest@example.test") return false;
  if (/^hostinger-payment-rehearsal-(full|percentage|fixed)$/.test(id)) {
    return booking.product === "transfer" && booking.draft?.transfer?.from === "airport" &&
      booking.draft?.transfer?.to === "hurghada";
  }
  const fixture = /^hostinger-commercial-rehearsal-(parasail-[123]|luxor|sahl)-(\d{4}-\d{2}-\d{2})$/.exec(id);
  if (!fixture || booking.draft.customer.firstName !== "Synthetic" ||
      booking.draft.customer.lastName !== "Guest" ||
      booking.draft.customer.phone?.replace(/\s/g, "") !== "+491701234567" ||
      booking.liveaboard || booking.privateCatalogReleaseId ||
      booking.quotation?.requestedCurrency !== "EUR") return false;
  const [, scenario, date] = fixture;
  if (scenario === "sahl") {
    const t = booking.draft.transfer;
    return booking.product === "transfer" && t?.from === "airport" && t.to === "sahl-hasheesh" &&
      t.trip === "one-way" && t.vehicle === "sedan" && t.passengers === 2 &&
      t.outbound?.dateTime === date + "T13:00" && !t.returning;
  }
  const e = booking.draft.experience;
  const parasail = scenario.startsWith("parasail-");
  return booking.product === "experience" && e?.tourId === (parasail ? "11809" : "3072") &&
    e.mode === "shared" && e.date === date && e.departure === (parasail ? "09:00" : "05:00") &&
    booking.quotation.departure === e.departure && e.participants?.adults === 2 &&
    e.participants.children === 0 && e.participants.infants === 0;
}
