import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import { flexibleTermsEnabled, hostingerPaymentRehearsalEnabled, syntheticPaymentRehearsalBooking } from "./payment-mode.ts";
import { decideLiveaboardHold } from "./liveaboard-reservations.ts";
import { snapshotPaymentTerms } from "./payment-terms.ts";
import { calculateCheckout } from "../lib/booking-checkout.ts";
import { checkoutDependencies } from "../lib/checkout-dependencies.ts";
import { quotePrivateTransfer } from "../lib/private-transfers.ts";
import { checkInventoryForApproval, inventoryEnabled } from "./admin-availability.ts";
import { loadPrivateBookingRelease } from "./private-catalog-releases.ts";
import { quoteReleasedExperience } from "./private-catalog-rates.ts";
import type { PendingBookingRequest } from "./booking-request-intake.ts";

export type BookingReviewAction = "status" | "approve" | "decline";
type Decision = "approved" | "declined";
type TransferRequest = Extract<PendingBookingRequest, { product: "transfer" }>;
type ExperienceRequest = Extract<PendingBookingRequest, { product: "experience" }>;

export function isBookingReference(value: string) {
  return /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value);
}

export function parseBookingPayload(payload: unknown): PendingBookingRequest | undefined {
  const request = (typeof payload === "string" ? JSON.parse(payload) : payload) as PendingBookingRequest | undefined;
  return request?.product === "transfer" || request?.product === "experience" ? request : undefined;
}

function transferMessage(reference: string, decision: Decision, request: TransferRequest, paymentNote?: string) {
  const { language, paymentPreference, transfer } = request.draft;
  const german = language === "de";
  if (decision === "declined") {
    return german
      ? `Wir können die Transferanfrage ${reference} leider nicht bestätigen.`
      : `We are unable to confirm transfer request ${reference}.`;
  }

  const total = new Intl.NumberFormat(german ? "de-DE" : "en", { style: "currency", currency: "EUR" })
    .format(request.quotation.totalCents / 100);
  const localTime = (dateTime: string) => dateTime.replace("T", " ");
  return [
    german ? `Privattransfer bestätigt. Referenz ${reference}.` : `Private transfer confirmed. Reference ${reference}.`,
    german ? `Abholung (ägyptische Ortszeit): ${localTime(transfer.outbound.dateTime)}`
      : `Pickup (Egypt local time): ${localTime(transfer.outbound.dateTime)}`,
    ...(transfer.returning ? [german ? `Rückfahrt: ${localTime(transfer.returning.dateTime)}`
      : `Return: ${localTime(transfer.returning.dateTime)}`] : []),
    german ? `Gesamtpreis: ${total}.` : `Total fare: ${total}.`,
    paymentNote ?? (paymentPreference === "cash"
      ? german ? "Bitte zahle am Tag des Transfers in bar." : "Please pay in cash on the day of the transfer."
      : german ? "Wir stimmen die Zahlungsdetails separat mit dir ab." : "We will arrange payment details with you separately.")
  ].join("\n");
}

function experienceMessage(reference: string, decision: Decision, request: ExperienceRequest, paymentNote?: string) {
  const { experience, language, paymentPreference } = request.draft;
  const de = language === "de";
  if (decision === "declined") {
    return de ? `Wir können die Erlebnisanfrage ${reference} leider nicht bestätigen.`
      : `We are unable to confirm experience request ${reference}.`;
  }
  const total = new Intl.NumberFormat(de ? "de-DE" : "en", { style: "currency", currency: "EUR" })
    .format(request.quotation.breakdown!.total);
  const date = [experience.date, request.quotation.departure].filter(Boolean).join(" ");
  if (request.liveaboard) {
    const trip = request.liveaboard;
    return [
      de ? `Private Tauchsafari-Probe bestätigt. Referenz ${reference}.` : `Private liveaboard rehearsal confirmed. Reference ${reference}.`,
      `${trip.vessel} · ${trip.departurePort} → ${trip.arrivalPort}`,
      `${date} – ${trip.endsOn}`,
      de ? `Gesamtpreis: ${total}.` : `Total fare: ${total}.`,
      trip.cancellation,
      paymentNote ?? (de ? "Private Simulation. Es ist keine Zahlung fällig." : "Private simulation. No payment is due.")
    ].join("\n");
  }
  return [
    de ? `Erlebnis bestätigt. Referenz ${reference}.` : `Experience confirmed. Reference ${reference}.`,
    de ? `Termin (ägyptische Ortszeit): ${date}` : `Date (Egypt local time): ${date}`,
    de ? `Gesamtpreis: ${total}.` : `Total fare: ${total}.`,
    paymentNote ?? (paymentPreference === "cash"
      ? de ? "Bitte zahle am Tag des Erlebnisses in bar." : "Please pay in cash on the day of the experience."
      : de ? "Wir stimmen die Zahlungsdetails separat mit dir ab." : "We will arrange payment details with you separately.")
  ].join("\n");
}

export function formatCustomerConfirmation(reference: string, request: PendingBookingRequest, language: "en" | "de", paymentNote?: string) {
  return request.product === "transfer"
    ? transferMessage(reference, "approved", { ...request, draft: { ...request.draft, language } }, paymentNote)
    : experienceMessage(reference, "approved", { ...request, draft: { ...request.draft, language } }, paymentNote);
}

async function quoteStillValid(connection: PoolConnection, request: PendingBookingRequest, now: Date) {
  if (request.product === "transfer") {
    const current = quotePrivateTransfer(request.draft.transfer, undefined, now);
    return current.status === "priced" && current.totalCents === request.quotation.totalCents;
  }
  const previous = request.quotation;
  const release = request.privateCatalogReleaseId
    ? await loadPrivateBookingRelease(connection, request.privateCatalogReleaseId) : null;
  if (request.privateCatalogReleaseId && !release) return false;
  const current = release ? quoteReleasedExperience(release.rates, request.draft.experience, now)
    : calculateCheckout(checkoutDependencies, request.draft.experience, now);
  return current.valid && previous.status === "priced" && previous.breakdown !== null
    && current?.status === "priced" && current.breakdown !== null
    && current.departure === previous.departure
    && current.requestedCurrency === previous.requestedCurrency
    && current.convertedTotal === previous.convertedTotal
    && Object.entries(current.breakdown).every(([key, amount]) =>
      previous.breakdown?.[key as keyof typeof current.breakdown] === amount);
}

export async function reviewBooking(pool: Pool, action: BookingReviewAction, reference: string, options: {
  now?: Date;
  availabilityConfirmed?: boolean;
  acceptedPaymentPolicy?: string;
  product?: PendingBookingRequest["product"];
  operatorId?: string;
} = {}) {
  if (!isBookingReference(reference)) return { status: "invalid-reference" } as const;
  if (action === "approve" && options.availabilityConfirmed !== true) {
    return { status: "availability-confirmation-required" } as const;
  }
  const normalizedReference = reference.toLowerCase();
  const connection = await pool.getConnection();
  let committed = false;
  try {
    const useInventory = inventoryEnabled();
    if (useInventory) await connection.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
    await connection.beginTransaction();
    const [requests] = await connection.execute<RowDataPacket[]>(
      "SELECT request_key, payload FROM booking_requests WHERE reference = ? FOR UPDATE",
      [normalizedReference]
    );
    const row = requests[0];
    const request = parseBookingPayload(row?.payload);
    if (!request || (options.product && request.product !== options.product)) {
      return { status: "not-found" } as const;
    }
    if (action !== "status" && hostingerPaymentRehearsalEnabled() &&
        !syntheticPaymentRehearsalBooking(row.request_key, request)) return { status: "not-found" } as const;
    const table = request.product === "transfer" ? "transfer_booking_decisions" : "experience_booking_decisions";
    const [decisions] = await connection.execute<RowDataPacket[]>(
      `SELECT decision FROM ${table} WHERE request_key = ? FOR UPDATE`, [row.request_key]
    );
    const recorded = decisions[0]?.decision as Decision | undefined;
    const requested = action === "approve" ? "approved" : action === "decline" ? "declined" : undefined;
    if (recorded && requested && recorded !== requested) {
      return { status: "conflict", decision: recorded, reference: normalizedReference } as const;
    }

    const decision = recorded ?? requested;
    if (!decision) return { status: "pending-approval", reference: normalizedReference } as const;
    if (!recorded && request.product === "experience" && !options.operatorId) {
      return { status: "operator-required" } as const;
    }
    const liveaboard = request.product === "experience" ? request.liveaboard : undefined;
    if (!recorded && decision === "approved" && liveaboard && !flexibleTermsEnabled()) {
      return { status: "payment-terms-required", reason: "missing", reference: normalizedReference } as const;
    }
    if (!recorded && liveaboard &&
      !await decideLiveaboardHold(connection, row.request_key, liveaboard, decision, options.now ?? new Date())) {
      return { status: "liveaboard-hold-unavailable", reference: normalizedReference } as const;
    }
    if (!recorded && !liveaboard && decision === "approved" && !await quoteStillValid(connection, request, options.now ?? new Date())) {
      return { status: "quote-no-longer-valid", reference: normalizedReference } as const;
    }

    if (useInventory && !recorded && !liveaboard && decision === "approved" && request.product === "experience") {
      const issue = await checkInventoryForApproval(connection, request, options.now);
      if (issue) return { status: issue, reference: normalizedReference } as const;
    }

    const message = request.product === "transfer"
      ? transferMessage(normalizedReference, decision, request)
      : experienceMessage(normalizedReference, decision, request);
    if (!recorded) {
      if (decision === "approved" && flexibleTermsEnabled()) {
        const terms = await snapshotPaymentTerms(connection, row.request_key, request, options.now ?? new Date(), options.acceptedPaymentPolicy);
        if (terms !== "created" && terms !== "simulated") {
          return { status: "payment-terms-required", reason: terms, reference: normalizedReference } as const;
        }
      }
      await connection.execute(
        `INSERT INTO ${table} (request_key, decision, availability_confirmed, decided_at) VALUES (?, ?, ?, UTC_TIMESTAMP(3))`,
        [row.request_key, decision, decision === "approved"]
      );
      if (options.operatorId) {
        await connection.execute(
          `INSERT INTO booking_admin_audit (request_key, operator_id, action, occurred_at)
           SELECT request_key, ?, decision, decided_at FROM ${table} WHERE request_key = ?`,
          [options.operatorId, row.request_key]
        );
      }
    }
    await connection.commit();
    committed = true;
    return { status: decision, reference: normalizedReference, customerMessage: message };
  } finally {
    try {
      if (!committed) await connection.rollback();
    } finally {
      connection.release();
    }
  }
}
