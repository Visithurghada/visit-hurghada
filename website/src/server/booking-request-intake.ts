import business from "../data/business-config.json" with { type: "json" };
import {
  getReviewedExperiencePrice,
  validateBookingRequest,
  type BookingRequestDependencies,
  type BookingRequestInput,
  type BookingRequestResult
} from "../lib/booking-request.ts";
import {
  validateTransferBookingRequest,
  type TransferBookingRequestInput
} from "../lib/transfer-booking-request.ts";

type ExperienceIntake = {
  product: "experience";
  privateCatalogReleaseId?: string;
  draft: NonNullable<NonNullable<BookingRequestResult["draft"]>["draft"]>;
  quotation: NonNullable<NonNullable<BookingRequestResult["draft"]>["quotation"]>;
  legalAcceptance: NonNullable<BookingRequestResult["legal"]>["entries"];
};

export type BookingSubmission = (BookingRequestInput & { product?: "experience" }) | TransferBookingRequestInput;

export type PendingBookingRequest = (ExperienceIntake |
  NonNullable<ReturnType<typeof validateTransferBookingRequest>>) & {
    receivedAt: string;
    notification: { recipient: string; type: "booking-request-received" };
  };

export type StorePendingBookingRequest = (
  requestKey: string,
  request: PendingBookingRequest,
  mode?: "create-or-replay" | "replay-only"
) => Promise<
  | { status: "created" | "replayed"; reference: string }
  | { status: "conflict" }
  | { status: "quote-changed" }
>;

function validateExperienceIntake(
  dependencies: BookingRequestDependencies,
  input: BookingRequestInput,
  now: Date
): ExperienceIntake | null {
  const result = validateBookingRequest(dependencies, input, { now });
  if (!result.valid || result.legal?.status !== "verified" || !result.draft?.draft || !result.draft.quotation) {
    return null;
  }
  return {
    product: "experience",
    draft: result.draft.draft,
    quotation: result.draft.quotation,
    legalAcceptance: result.legal.entries
  };
}

export async function receiveBookingRequest(
  dependencies: BookingRequestDependencies,
  store: StorePendingBookingRequest,
  requestKey: string,
  input: BookingSubmission,
  now = new Date()
) {
  if (
    dependencies.draft.checkout.checkoutEnabled !== true ||
    dependencies.legalPolicy.submissionEnabled !== true
  ) {
    return { status: "unavailable" } as const;
  }
  if (typeof requestKey !== "string" || !/^[a-zA-Z0-9_-]{22,128}$/.test(requestKey) || !input) {
    return { status: "invalid" } as const;
  }

  const data = input.product === "transfer"
    ? validateTransferBookingRequest(dependencies, input, now)
    : input.product === undefined || input.product === "experience"
      ? validateExperienceIntake(dependencies, input, now) : null;
  if (!data) {
    return { status: "invalid" } as const;
  }

  let mode: Parameters<StorePendingBookingRequest>[2];
  if (data.product === "experience" && input.product !== "transfer") {
    const currentPrice = data.quotation.status === "inquiry" ? null : getReviewedExperiencePrice(data.quotation);
    const reviewedPrice = input.reviewedPrice;
    if (currentPrice === undefined || reviewedPrice === undefined) return { status: "invalid" } as const;
    if (reviewedPrice !== null && (typeof reviewedPrice.currency !== "string"
      || !Number.isSafeInteger(reviewedPrice.baseTotalMinor) || reviewedPrice.baseTotalMinor < 0
      || !Number.isSafeInteger(reviewedPrice.displayTotalMinor) || reviewedPrice.displayTotalMinor < 0)) {
      return { status: "invalid" } as const;
    }

    if (currentPrice?.currency !== reviewedPrice?.currency || currentPrice?.baseTotalMinor !== reviewedPrice?.baseTotalMinor
      || currentPrice?.displayTotalMinor !== reviewedPrice?.displayTotalMinor) {
      // A retry can recover a receipt even if the price changed after the first request.
      mode = "replay-only";
    }
  }

  // The adapter stores the request and its pending notification atomically.
  const stored = await store(requestKey, {
    ...data,
    receivedAt: now.toISOString(),
    notification: {
      recipient: business.contact.email,
      type: "booking-request-received"
    }
  }, mode);

  if (stored.status === "conflict" || stored.status === "quote-changed") {
    return stored;
  }
  return {
    status: "pending-approval",
    reference: stored.reference,
    paymentDueNow: false
  } as const;
}
