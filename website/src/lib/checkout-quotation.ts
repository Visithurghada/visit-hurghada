import {
  calculateCheckout,
  type CheckoutDependencies,
  type CheckoutInput,
  type CheckoutResult
} from "./booking-checkout.ts";

import type {
  CheckoutSelection
} from "./checkout-selection.ts";

export interface QuotationAgeDetails {
  participantAges?: number[];
  ageExtras?: CheckoutInput["ageExtras"];
}

export type QuotationStatus =
  | "missing-selection"
  | "unknown-experience"
  | "pending-pickup"
  | "priced"
  | "inquiry"
  | "invalid";

export interface CheckoutQuotation {
  status: QuotationStatus;
  selection: CheckoutSelection | null;
  input: CheckoutInput | null;
  result: CheckoutResult | null;
  experienceTitle: string | null;
  canReview: boolean;
  canSubmit: false;
  canReserve: false;
  canPay: false;
}

export function createCheckoutQuotation(
  dependencies: CheckoutDependencies,
  selection: CheckoutSelection | null,
  pickupZoneId: string | null,
  currency: string,
  now = new Date(),
  ageDetails: QuotationAgeDetails = {},
  options: {
    previewAgePricing?: boolean;
  } = {}
): CheckoutQuotation {

  const state: CheckoutQuotation = {
    status: "missing-selection",
    selection,
    input: null,
    result: null,
    experienceTitle: null,
    canReview: false,
    canSubmit: false,
    canReserve: false,
    canPay: false
  };

  if (!selection) {
    return state;
  }

  const exists =
    Object.prototype.hasOwnProperty.call(
      dependencies.tours,
      selection.tourId
    );

  if (!exists) {
    return {
      ...state,
      status: "unknown-experience"
    };
  }

  const tour = dependencies.tours[
    selection.tourId
  ] as typeof dependencies.tours[string] & {
    title?: string;
  };

  state.experienceTitle =
    tour.title || selection.tourId;

  if (
    typeof pickupZoneId !== "string" ||
    !pickupZoneId.trim()
  ) {
    return {
      ...state,
      status: "pending-pickup"
    };
  }

  const input: CheckoutInput = {
    tourId: selection.tourId,
    mode: selection.mode,
    date: selection.date,
    departure: selection.departure ?? undefined,
    participants: {
      adults: selection.participants.adults,
      children: selection.participants.children,
      infants: selection.participants.infants
    },
    pickupZoneId: pickupZoneId.trim(),
    extras: [],

    ...(ageDetails.participantAges !== undefined
      ? {
          participantAges:
            ageDetails.participantAges
        }
      : {}),

    ...(ageDetails.ageExtras !== undefined
      ? {
          ageExtras: ageDetails.ageExtras
        }
      : {}),
    promotionalCode: null,
    currency
  };

  const result = calculateCheckout(
    dependencies,
    input,
    now,
    options
  );

  return {
    ...state,
    status: result.status,
    input,
    result,
    canReview:
      result.status === "inquiry" ||
      (
        result.status === "priced" &&
        result.valid &&
        result.breakdown !== null &&
        result.convertedTotal !== null
      )
  };
}
