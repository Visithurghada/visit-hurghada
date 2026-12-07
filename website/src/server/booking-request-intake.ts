import business from "../data/business-config.json" with { type: "json" };
import {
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
  request: PendingBookingRequest
) => Promise<
  | { status: "created" | "replayed"; reference: string }
  | { status: "conflict" }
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

  // The adapter stores the request and its pending notification atomically.
  const stored = await store(requestKey, {
    ...data,
    receivedAt: now.toISOString(),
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
