import business from "../data/business-config.json" with { type: "json" };
import {
  validateBookingRequest,
  type BookingRequestDependencies,
  type BookingRequestInput,
  type BookingRequestResult
} from "../lib/booking-request.ts";

interface PendingBookingRequest {
  receivedAt: string;
  draft: NonNullable<NonNullable<BookingRequestResult["draft"]>["draft"]>;
  quotation: NonNullable<NonNullable<BookingRequestResult["draft"]>["quotation"]>;
  legalAcceptance: NonNullable<BookingRequestResult["legal"]>["entries"];
  notification: {
    recipient: string;
    type: "booking-request-received";
  };
}

// A production adapter must store the request and its pending notification in
// one transaction. Replays must return the original reference without
// creating another notification. A reused key with different intent conflicts.
export type StorePendingBookingRequest = (
  requestKey: string,
  request: PendingBookingRequest
) => Promise<
  | { status: "created" | "replayed"; reference: string }
  | { status: "conflict" }
>;

export async function receiveBookingRequest(
  dependencies: BookingRequestDependencies,
  store: StorePendingBookingRequest,
  requestKey: string,
  input: BookingRequestInput,
  now = new Date()
) {
  if (
    dependencies.draft.checkout.checkoutEnabled !== true ||
    dependencies.legalPolicy.submissionEnabled !== true
  ) {
    return { status: "unavailable" } as const;
  }

  if (typeof requestKey !== "string" || !/^[a-zA-Z0-9_-]{22,128}$/.test(requestKey)) {
    return { status: "invalid" } as const;
  }

  const result = validateBookingRequest(dependencies, input, { now });
  if (
    !result.valid ||
    result.legal?.status !== "verified" ||
    !result.draft?.draft ||
    !result.draft.quotation
  ) {
    return { status: "invalid" } as const;
  }

  const stored = await store(requestKey, {
    receivedAt: now.toISOString(),
    draft: result.draft.draft,
    quotation: result.draft.quotation,
    legalAcceptance: result.legal.entries,
    notification: {
      recipient: business.contact.email,
      type: "booking-request-received"
    }
  });

  if (stored.status === "conflict") {
    return { status: "conflict" } as const;
  }

  return {
    status: "pending-approval",
    reference: stored.reference,
    paymentDueNow: false
  } as const;
}
