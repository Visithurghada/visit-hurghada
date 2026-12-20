import {
  validateBookingDraft
} from "./booking-draft.ts";
import type { CheckoutResult } from "./booking-checkout.ts";

import {
  validateLegalAcceptance,
  type LegalAcceptanceInput,
  type LegalAcceptancePolicy,
  type LegalFingerprintRegistry
} from "./legal-acceptance.ts";

type DraftDependencies =
  Parameters<typeof validateBookingDraft>[0];

type DraftInput =
  Parameters<typeof validateBookingDraft>[1];

type DraftResult =
  ReturnType<typeof validateBookingDraft>;

type LegalResult =
  ReturnType<typeof validateLegalAcceptance>;

export interface BookingRequestDependencies {
  draft: DraftDependencies;
  legalPolicy: LegalAcceptancePolicy;
  fingerprints: LegalFingerprintRegistry;
}

export interface BookingRequestInput {
  draft: DraftInput;
  legal: LegalAcceptanceInput;
  reviewedPrice?: ReviewedExperiencePrice | null;
}

export interface ReviewedExperiencePrice {
  currency: string;
  baseTotalMinor: number;
  displayTotalMinor: number;
}

export function getReviewedExperiencePrice(quotation: CheckoutResult | null): ReviewedExperiencePrice | undefined {
  if (quotation?.status !== "priced" || !quotation.valid || !quotation.breakdown || quotation.convertedTotal === null) return;
  return {
    currency: quotation.requestedCurrency,
    baseTotalMinor: Math.round(quotation.breakdown.total * 100),
    displayTotalMinor: Math.round(quotation.convertedTotal * 100)
  };
}

export interface BookingRequestResult {
  valid: boolean;

  status:
    | "invalid"
    | "booking-preview"
    | "inquiry-preview";

  errors: {
    source: "request" | "draft" | "legal";
    field: string;
    code: string;
  }[];

  draft: DraftResult | null;
  legal: LegalResult | null;

  manualApprovalRequired: true;
  serverValidationRequired: true;
  serverTimestampRequired: true;
  permanentRecordRequired: true;

  inventoryConfirmed: false;
  priceGuaranteed: false;
  paymentDueNow: false;

  canSubmit: false;
  canReserve: false;
  canPay: false;
}

export function validateBookingRequest(
  dependencies: BookingRequestDependencies,
  input: BookingRequestInput,
  options: {
    preview?: boolean;
    previewAgePricing?: boolean;
    now?: Date;
  } = {}
): BookingRequestResult {

  const result: BookingRequestResult = {
    valid: false,
    status: "invalid",
    errors: [],
    draft: null,
    legal: null,

    manualApprovalRequired: true,
    serverValidationRequired: true,
    serverTimestampRequired: true,
    permanentRecordRequired: true,

    inventoryConfirmed: false,
    priceGuaranteed: false,
    paymentDueNow: false,

    canSubmit: false,
    canReserve: false,
    canPay: false
  };

  const now = options.now ?? new Date();

  if (
    !(now instanceof Date) ||
    !Number.isFinite(now.getTime())
  ) {

    result.errors.push({
      source: "request",
      field: "now",
      code: "invalid_validation_date"
    });

    return result;
  }

  if (!input?.draft || !input?.legal) {

    result.errors.push({
      source: "request",
      field: "request",
      code: "invalid_request_structure"
    });

    return result;
  }

  if (input.draft.language !== input.legal.language) {

    result.errors.push({
      source: "request",
      field: "language",
      code: "language_mismatch"
    });

    return result;
  }

  const draft = validateBookingDraft(
    dependencies.draft,
    input.draft,
    now,
    {
      previewAgePricing:
        options.preview === true &&
        options.previewAgePricing === true
    }
  );

  const legal = validateLegalAcceptance(
    dependencies.legalPolicy,
    dependencies.fingerprints,
    input.legal,
    {
      preview: options.preview === true,
      now
    }
  );

  for (const error of draft.errors) {

    result.errors.push({
      source: "draft",
      field: error.field,
      code: error.code
    });
  }

  for (const error of legal.errors) {

    result.errors.push({
      source: "legal",
      field: "legalAcceptance",
      code: error
    });
  }

  if (
    result.errors.length > 0 ||
    !draft.valid ||
    !draft.draft ||
    !legal.valid
  ) {
    return result;
  }

  const experience = draft.draft.experience;

  draft.draft.experience = {
    tourId: experience.tourId,
    mode: experience.mode,
    date: experience.date,
    departure: experience.departure,

    participants: {
      adults: experience.participants.adults,
      children: experience.participants.children,
      infants: experience.participants.infants
    },

    pickupZoneId: experience.pickupZoneId,

    extras: (experience.extras ?? []).map(
      item => ({
        id: item.id,
        ...(item.quantity !== undefined
          ? { quantity: item.quantity }
          : {})
      })
    ),

    ...(experience.participantAges !== undefined
      ? {
          participantAges: [
            ...experience.participantAges
          ]
        }
      : {}),

    ...(experience.ageExtras !== undefined
      ? {
          ageExtras: experience.ageExtras.map(
            item => ({
              id: item.id
            })
          )
        }
      : {}),

    promotionalCode:
      experience.promotionalCode ?? null,

    currency: experience.currency
  };

  return {
    ...result,

    valid: true,

    status:
      draft.status === "inquiry-review"
        ? "inquiry-preview"
        : "booking-preview",

    draft,
    legal
  };
}
