import type { Pool, RowDataPacket } from "mysql2/promise";
import { quotePrivateTransfer } from "../lib/private-transfers.ts";
import type { PendingBookingRequest } from "./booking-request-intake.ts";

export type TransferReviewAction = "status" | "approve" | "decline";
type Decision = "approved" | "declined";
type TransferRequest = Extract<PendingBookingRequest, { product: "transfer" }>;

function customerMessage(reference: string, decision: Decision, request: TransferRequest) {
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
    paymentPreference === "cash"
      ? german ? "Bitte zahle am Tag des Transfers in bar." : "Please pay in cash on the day of the transfer."
      : german ? "Wir senden dir den Zahlungslink separat per E-Mail." : "We will email your payment link separately."
  ].join("\n");
}

export async function reviewTransferBooking(pool: Pool, action: TransferReviewAction, reference: string, options: { now?: Date; availabilityConfirmed?: boolean } = {}) {
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(reference)) {
    return { status: "invalid-reference" } as const;
  }
  if (action === "approve" && options.availabilityConfirmed !== true) {
    return { status: "availability-confirmation-required" } as const;
  }
  const normalizedReference = reference.toLowerCase();
  const connection = await pool.getConnection();
  let committed = false;
  try {
    await connection.beginTransaction();
    const [requests] = await connection.execute<RowDataPacket[]>(
      "SELECT request_key, payload FROM booking_requests WHERE reference = ? FOR UPDATE",
      [normalizedReference]
    );
    const row = requests[0];
    const payload = row?.payload;
    const request = (typeof payload === "string" ? JSON.parse(payload) : payload) as PendingBookingRequest | undefined;
    if (request?.product !== "transfer") return { status: "not-found" } as const;

    const [decisions] = await connection.execute<RowDataPacket[]>(
      "SELECT decision FROM transfer_booking_decisions WHERE request_key = ? FOR UPDATE",
      [row.request_key]
    );
    const recorded = decisions[0]?.decision as Decision | undefined;
    const requested = action === "approve" ? "approved" : action === "decline" ? "declined" : undefined;

    if (recorded && requested && recorded !== requested) {
      return { status: "conflict", decision: recorded, reference: normalizedReference } as const;
    }
    const decision = recorded ?? requested;
    if (!decision) return { status: "pending-approval", reference: normalizedReference } as const;

    if (!recorded && decision === "approved") {
      const currentQuote = quotePrivateTransfer(request.draft.transfer, undefined, options.now ?? new Date());
      if (currentQuote.status !== "priced" || currentQuote.totalCents !== request.quotation.totalCents) {
        return { status: "quote-no-longer-valid", reference: normalizedReference } as const;
      }
    }

    const message = customerMessage(normalizedReference, decision, request);
    if (!recorded) {
      await connection.execute(
        "INSERT INTO transfer_booking_decisions (request_key, decision, availability_confirmed, decided_at) VALUES (?, ?, ?, UTC_TIMESTAMP(3))",
        [row.request_key, decision, decision === "approved"]
      );
    }
    await connection.commit();
    committed = true;
    return { status: decision, reference: normalizedReference, customerMessage: message };
  } finally {
    try {
      // Also releases locks on early returns and failed statements.
      if (!committed) await connection.rollback();
    } finally {
      connection.release();
    }
  }
}
