import { applyReleasedExperienceRates, type ReleasedRate } from "./catalog-release-rates.ts";
import {
  calculatePrice,
  type BookingConfig,
  type Participants
} from "./booking-pricing.ts";

import {
  checkAvailability,
  type AvailabilityConfig,
  type BookingPolicies
} from "./booking-availability.ts";

import {
  calculatePickup,
  type GlobalPickupConfig,
  type TourPickupConfig
} from "./booking-pickup.ts";

import {
  calculateExtras,
  type TourExtrasConfig,
  type ExtraSelection
} from "./booking-extras.ts";

import {
  calculateDiscount,
  type PromotionsConfig
} from "./booking-discounts.ts";

import {
  convertPrice,
  getExchangeRate
} from "./currency.ts";

import {
  calculateAgeExtras,
  type AgeExtrasConfig,
  type AgeExtraSelection
} from "./booking-age-extras.ts";

import {
  type ParticipantAgePolicy
} from "./booking-participant-ages.ts";

export type CheckoutMode =
  | "private"
  | "shared";

export type CheckoutStatus =
  | "priced"
  | "inquiry"
  | "invalid";

export interface CheckoutPolicy {
  checkoutEnabled: boolean;
  bookingConfirmation: string;

  currency: {
    baseCurrency: string;
    paymentCurrencies: string[];
    lockExchangeRateOnApproval: boolean;
  };

  pickup: GlobalPickupConfig & {
    required: boolean;
    selfArrivalAllowed: boolean;
    selectionRequired: boolean;
  };

  extras: {
    supported: boolean;
  };

  discounts: {
    supported: boolean;
    enabled: boolean;
    calculationBasis: string;
    stackingAllowed: boolean;
  };

  taxes: {
    mandatoryTaxesIncluded: boolean;
    addTaxAtCheckout: boolean;
  };
}

export interface CheckoutDependencies {
  catalogRates?: readonly ReleasedRate[];
  checkout: CheckoutPolicy;
  policies: BookingPolicies;

  tours: Record<
    string,
    BookingConfig & AvailabilityConfig & {
      participantRules?: {
        ageVerificationRequired?: boolean;
      };
    }
  >;

  pickup: Record<
    string,
    TourPickupConfig
  >;

  extras: Record<
    string,
    TourExtrasConfig
  >;

  promotions: PromotionsConfig;

  participantAges?: {
    enabled: boolean;
    experiences: Record<string, {
      enabled: boolean;
      required: boolean;
      ageReference: string;
      collectDateOfBirth: boolean;
      serverValidationRequired: boolean;
      policy: ParticipantAgePolicy;
    }>;
  };

  ageExtras?: {
    enabled: boolean;
    currency: string;
    experiences: Record<string, AgeExtrasConfig>;
  };
}

export interface CheckoutInput {
  tourId: string;
  mode: CheckoutMode;
  date: string;
  departure?: string;
  participants: Participants;
  pickupZoneId: string | null;
  extras?: ExtraSelection[];
  participantAges?: number[];
  ageExtras?: AgeExtraSelection[];
  promotionalCode?: string | null;
  currency: string;
}

export interface CheckoutBreakdown {
  tourSubtotal: number;
  pickupSubtotal: number;
  extrasSubtotal: number;
  discount: number;
  taxAdded: number;
  total: number;
}

export interface CheckoutResult {
  valid: boolean;
  status: CheckoutStatus;
  reason: string;
  tourId: string;
  mode: CheckoutMode;
  date: string;
  departure: string | null;

  baseCurrency: "EUR";
  requestedCurrency: string;

  breakdown: CheckoutBreakdown | null;

  convertedTotal: number | null;
  exchangeRate: number | null;

  availability: ReturnType<
    typeof checkAvailability
  > | null;

  pricing: ReturnType<
    typeof calculatePrice
  > | null;

  pickup: ReturnType<
    typeof calculatePickup
  > | null;

  extras: ReturnType<
    typeof calculateExtras
  > | null;

  ageExtras: ReturnType<
    typeof calculateAgeExtras
  > | null;

  discount: ReturnType<
    typeof calculateDiscount
  > | null;

  taxesIncluded: boolean;
  checkoutEnabled: boolean;

  inventoryConfirmed: false;
  priceGuaranteed: false;
  exchangeRateLocked: false;

  manualApprovalRequired: true;
  canReserve: false;
  canPay: false;
}

function toCents(
  amount: number | null
): number | null {

  if (
    amount === null ||
    !Number.isFinite(amount) ||
    amount < 0
  ) {
    return null;
  }

  const cents = Math.round(amount * 100);

  if (
    !Number.isSafeInteger(cents) ||
    Math.abs(amount * 100 - cents) > 0.000001
  ) {
    return null;
  }

  return cents;
}

function ownEntry<T>(
  records: Record<string, T>,
  key: string
): T | undefined {

  return Object.prototype.hasOwnProperty.call(
    records,
    key
  )
    ? records[key]
    : undefined;
}

export function calculateCheckout(
  dependencies: CheckoutDependencies,
  input: CheckoutInput,
  now = new Date(),
  options: {
    previewAgePricing?: boolean;
  } = {}
): CheckoutResult {

  dependencies = applyReleasedExperienceRates(dependencies.catalogRates ?? [], input, dependencies);
  const policy = dependencies.checkout;

  const state: CheckoutResult = {
    valid: false,
    status: "invalid",
    reason: "",
    tourId: input.tourId,
    mode: input.mode,
    date: input.date,
    departure: input.departure ?? null,

    baseCurrency: "EUR",
    requestedCurrency: input.currency,

    breakdown: null,
    convertedTotal: null,
    exchangeRate: null,

    availability: null,
    pricing: null,
    pickup: null,
    extras: null,
    ageExtras: null,
    discount: null,

    taxesIncluded:
      policy.taxes.mandatoryTaxesIncluded,

    checkoutEnabled:
      policy.checkoutEnabled,

    inventoryConfirmed: false,
    priceGuaranteed: false,
    exchangeRateLocked: false,

    manualApprovalRequired: true,
    canReserve: false,
    canPay: false
  };

  const finish = (
    status: CheckoutStatus,
    reason: string
  ): CheckoutResult => ({
    ...state,
    valid: status === "priced",
    status,
    reason
  });

  if (
    !(now instanceof Date) ||
    !Number.isFinite(now.getTime())
  ) {
    return finish(
      "invalid",
      "Invalid calculation date"
    );
  }

  if (
    typeof input.tourId !== "string" ||
    !input.tourId.trim()
  ) {
    return finish(
      "invalid",
      "Invalid experience ID"
    );
  }

  if (
    input.mode !== "private" &&
    input.mode !== "shared"
  ) {
    return finish(
      "invalid",
      "Invalid booking mode"
    );
  }

  const tour = ownEntry(
    dependencies.tours,
    input.tourId
  );

  if (!tour) {
    return finish(
      "invalid",
      "Experience not found"
    );
  }

  if (
    !policy.currency.paymentCurrencies.includes(
      input.currency
    ) ||
    getExchangeRate(input.currency) === null
  ) {
    return finish(
      "invalid",
      "Requested currency unavailable"
    );
  }

  const guests = input.participants;

  if (
    !guests ||
    ![
      guests.adults,
      guests.children,
      guests.infants
    ].every(
      count =>
        Number.isSafeInteger(count) &&
        count >= 0
    ) ||
    guests.adults < 1 ||
    !Number.isSafeInteger(
      guests.adults +
      guests.children +
      guests.infants
    )
  ) {
    return finish(
      "invalid",
      "Invalid participant count"
    );
  }

  if (
    typeof input.date !== "string" ||
    (
      input.departure !== undefined &&
      typeof input.departure !== "string"
    )
  ) {
    return finish(
      "invalid",
      "Invalid departure selection"
    );
  }

  if (
    input.extras !== undefined &&
    !Array.isArray(input.extras)
  ) {
    return finish(
      "invalid",
      "Invalid additional services"
    );
  }

  if (
    input.promotionalCode != null &&
    typeof input.promotionalCode !== "string"
  ) {
    return finish(
      "invalid",
      "Invalid promotional code"
    );
  }

  if (
    input.ageExtras !== undefined &&
    !Array.isArray(input.ageExtras)
  ) {
    return finish(
      "invalid",
      "Invalid age-dependent services"
    );
  }

  if (
    input.participantAges !== undefined &&
    !Array.isArray(input.participantAges)
  ) {
    return finish(
      "invalid",
      "Invalid participant ages"
    );
  }

  const selectedAgeExtras = input.ageExtras ?? [];

  const selectedExtras = input.extras ?? [];

  const previewAgePricing =
    options.previewAgePricing === true &&
    policy.checkoutEnabled === false;

  const agePolicy = dependencies.participantAges
    ? ownEntry(
        dependencies.participantAges.experiences,
        input.tourId
      )
    : undefined;

  const ageConfig = dependencies.ageExtras
    ? ownEntry(
        dependencies.ageExtras.experiences,
        input.tourId
      )
    : undefined;

  const ageValidationActive =
    dependencies.participantAges?.enabled === true &&
    agePolicy?.enabled === true;

  const ageExtrasActive =
    dependencies.ageExtras?.enabled === true &&
    ageConfig?.enabled === true;

  const mandatoryAgeVerification =
    tour.participantRules?.ageVerificationRequired === true ||
    agePolicy?.required === true;

  const requiresAgeCalculation =
    mandatoryAgeVerification ||
    input.participantAges !== undefined ||
    selectedAgeExtras.length > 0;

  if (
    selectedAgeExtras.length > 0 &&
    !policy.extras.supported
  ) {
    return finish(
      "invalid",
      "Additional services unavailable"
    );
  }

  if (
    selectedAgeExtras.length > 0 &&
    !previewAgePricing &&
    !ageExtrasActive
  ) {
    return finish(
      "invalid",
      "Age-dependent services unavailable"
    );
  }

  if (
    requiresAgeCalculation &&
    (
      !agePolicy ||
      (
        mandatoryAgeVerification &&
        agePolicy.required !== true
      ) ||
      (!ageValidationActive && !previewAgePricing)
    )
  ) {
    return finish(
      "invalid",
      "Participant age validation unavailable"
    );
  }

  const selectedStandardIds = new Set(
    selectedExtras.map(item => item?.id)
  );

  if (
    selectedAgeExtras.some(
      item => selectedStandardIds.has(item?.id)
    )
  ) {
    return finish(
      "invalid",
      "Duplicate additional service selection"
    );
  }

  const code =
    input.promotionalCode?.trim() ?? "";

  if (
    selectedExtras.length > 0 &&
    !policy.extras.supported
  ) {
    return finish(
      "invalid",
      "Additional services unavailable"
    );
  }

  if (
    code &&
    (
      !policy.discounts.supported ||
      !policy.discounts.enabled
    )
  ) {
    return finish(
      "invalid",
      "Promotional codes unavailable"
    );
  }

  if (requiresAgeCalculation) {

    if (
      !agePolicy ||
      agePolicy.ageReference !== "experience-date" ||
      agePolicy.collectDateOfBirth !== false ||
      agePolicy.serverValidationRequired !== true
    ) {
      return finish(
        "invalid",
        "Invalid participant age policy"
      );
    }

    if (
      selectedAgeExtras.length > 0 &&
      (
        !ageConfig ||
        dependencies.ageExtras?.currency !== "EUR"
      )
    ) {
      return finish(
        "invalid",
        "Invalid age-dependent catalogue"
      );
    }

    const ageResult = calculateAgeExtras(
      selectedAgeExtras.length > 0
        ? ageConfig!
        : { enabled: true, items: [] },
      agePolicy.policy,
      input.mode,
      guests,
      input.participantAges,
      selectedAgeExtras,
      { preview: previewAgePricing }
    );

    state.ageExtras = ageResult;

    if (!ageResult.valid) {
      return finish(
        "invalid",
        ageResult.reason
      );
    }
  }

  if (
    policy.currency.baseCurrency !== "EUR" ||
    policy.bookingConfirmation !== "manual" ||
    !policy.taxes.mandatoryTaxesIncluded ||
    policy.taxes.addTaxAtCheckout ||
    !policy.pickup.required ||
    policy.pickup.selfArrivalAllowed ||
    !policy.pickup.selectionRequired ||
    policy.discounts.calculationBasis !==
      "tour-subtotal" ||
    policy.discounts.stackingAllowed
  ) {
    return finish(
      "inquiry",
      "Checkout policy requires review"
    );
  }

  const availability = checkAvailability(
    tour,
    dependencies.policies,
    input.mode,
    input.date,
    input.departure,
    now
  );

  state.availability = availability;

  const inquiryStatuses = [
    "inquiry",
    "inquiry_only"
  ];

  if (
    availability.status !== "scheduled" &&
    !inquiryStatuses.includes(
      availability.status
    )
  ) {
    return finish(
      "invalid",
      availability.reason
    );
  }

  if (
    typeof input.pickupZoneId !== "string" ||
    !input.pickupZoneId.trim()
  ) {
    return finish(
      "invalid",
      "Please select your hotel pickup zone"
    );
  }

  if (
    availability.status === "inquiry_only"
  ) {
    return finish(
      "inquiry",
      availability.reason
    );
  }

  const pricing = calculatePrice(
    tour,
    input.mode,
    guests
  );

  state.pricing = pricing;

  if (!pricing.valid) {
    return finish(
      "invalid",
      pricing.error
    );
  }

  if (pricing.currency !== "EUR") {
    return finish(
      "inquiry",
      "Tour currency requires confirmation"
    );
  }

  const pickup = calculatePickup(
    policy.pickup,
    ownEntry(
      dependencies.pickup,
      input.tourId
    ),
    input.mode,
    input.pickupZoneId,
    guests
  );

  state.pickup = pickup;

  if (pickup.status === "not-offered") {
    return finish(
      "inquiry",
      "Mandatory pickup requires confirmation"
    );
  }

  if (pickup.status === "invalid") {
    return finish(
      "invalid",
      pickup.reason
    );
  }

  const extras = calculateExtras(
    ownEntry(
      dependencies.extras,
      input.tourId
    ),
    input.mode,
    guests,
    selectedExtras
  );

  state.extras = extras;

  if (extras.status === "invalid") {
    return finish(
      "invalid",
      extras.reason
    );
  }

  const discount = calculateDiscount(
    dependencies.promotions,
    {
      code,
      tourId: input.tourId,
      mode: input.mode,
      tourSubtotal: pricing.total,
      now
    }
  );

  state.discount = discount;

  if (!discount.valid) {
    return finish(
      "invalid",
      discount.reason
    );
  }

  if (pickup.status === "inquiry") {
    return finish(
      "inquiry",
      pickup.reason
    );
  }

  if (extras.status === "inquiry") {
    return finish(
      "inquiry",
      extras.reason
    );
  }

  if (availability.status === "inquiry") {
    return finish(
      "inquiry",
      availability.reason
    );
  }

  if (
    !pickup.valid ||
    !extras.valid ||
    pickup.currency !== "EUR" ||
    extras.currency !== "EUR"
  ) {
    return finish(
      "inquiry",
      "Quotation requires confirmation"
    );
  }

  const tourCents = toCents(pricing.total);
  const pickupCents = toCents(pickup.total);
  const standardExtrasCents = toCents(extras.total);

  const ageExtrasCents = state.ageExtras
    ? toCents(state.ageExtras.total)
    : 0;

  const extrasCents =
    standardExtrasCents === null ||
    ageExtrasCents === null ||
    !Number.isSafeInteger(
      standardExtrasCents + ageExtrasCents
    )
      ? null
      : standardExtrasCents + ageExtrasCents;
  const discountCents = toCents(
    discount.discount
  );

  if (
    tourCents === null ||
    pickupCents === null ||
    extrasCents === null ||
    discountCents === null ||
    discountCents > tourCents
  ) {
    return finish(
      "invalid",
      "Invalid quotation amounts"
    );
  }

  const totalCents =
    tourCents -
    discountCents +
    pickupCents +
    extrasCents;

  if (
    !Number.isSafeInteger(totalCents) ||
    totalCents < 0
  ) {
    return finish(
      "invalid",
      "Quotation exceeds calculation limits"
    );
  }

  const total = totalCents / 100;

  const converted = convertPrice(
    total,
    input.currency
  );

  if (
    converted.fallback ||
    converted.currency !== input.currency ||
    toCents(converted.amount) === null
  ) {
    return finish(
      "inquiry",
      "Currency conversion requires confirmation"
    );
  }

  state.breakdown = {
    tourSubtotal: tourCents / 100,
    pickupSubtotal: pickupCents / 100,
    extrasSubtotal: extrasCents / 100,
    discount: discountCents / 100,
    taxAdded: 0,
    total
  };

  state.convertedTotal = converted.amount;
  state.exchangeRate = converted.exchangeRate;

  return finish(
    "priced",
    "Quotation calculated. Subject to manual approval."
  );
}
