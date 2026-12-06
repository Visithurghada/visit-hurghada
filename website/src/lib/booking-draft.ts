import {
  calculateCheckout,
  type CheckoutDependencies,
  type CheckoutInput,
  type CheckoutResult
} from "./booking-checkout.ts";

export type PaymentPreference =
  | "online"
  | "cash";

export type BookingLanguage =
  | "en"
  | "de";

export interface CustomerDetails {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  country?: string;
  specialRequests?: string;
}

export interface AccommodationDetails {
  hotelName: string;
  roomNumber?: string;
}

export interface BookingDraftInput {
  experience: CheckoutInput;
  customer: CustomerDetails;
  accommodation: AccommodationDetails;
  paymentPreference: PaymentPreference;
  language: BookingLanguage;
  termsAccepted: boolean;
  privacyAcknowledged: boolean;
}

export interface BookingDraftPolicy {
  customer: {
    guestCheckoutEnabled: boolean;
  };

  pickup: {
    hotelNameRequiredWhenPickupApplies: boolean;
    roomNumberRequired: boolean;
  };

  payment: {
    online: {
      enabled: boolean;
      collectAfterApproval: boolean;
    };

    cash: {
      enabled: boolean;
      collectOnExperienceDay: boolean;
    };
  };
}

export interface DraftDependencies
  extends CheckoutDependencies {

  checkout:
    CheckoutDependencies["checkout"] &
    BookingDraftPolicy;
}

export interface DraftError {
  field: string;
  code: string;
}

export interface BookingDraftResult {
  valid: boolean;

  status:
    | "ready-for-review"
    | "inquiry-review"
    | "invalid";

  errors: DraftError[];

  quotation: CheckoutResult | null;

  draft: BookingDraftInput | null;

  manualApprovalRequired: true;
  paymentDueNow: false;
  canSubmit: false;
  canReserve: false;
  canPay: false;
}

function clean(
  value: unknown
): string {

  return typeof value === "string"
    ? value.trim()
    : "";
}

function validName(
  value: string
): boolean {

  return (
    value.length >= 1 &&
    value.length <= 100 &&
    /\p{L}/u.test(value) &&
    !/[\p{Cc}<>]/u.test(value)
  );
}

function validEmail(
  value: string
): boolean {

  return (
    value.length <= 254 &&
    /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/u
      .test(value)
  );
}

function normalizePhone(
  value: string
): string {

  return value.replace(
    /[\s().-]/g,
    ""
  );
}

function validPhone(
  value: string
): boolean {

  return /^\+[1-9]\d{6,14}$/
    .test(value);
}

export function normalizeRequiredBookingContact(data: CustomerDetails | undefined) {
  const customer = {
    firstName: clean(data?.firstName),
    lastName: clean(data?.lastName),
    email: clean(data?.email),
    phone: normalizePhone(clean(data?.phone))
  };

  return validName(customer.firstName) && validName(customer.lastName)
    && validEmail(customer.email) && validPhone(customer.phone)
    ? customer : null;
}

export function validateBookingDraft(
  dependencies: DraftDependencies,
  input: BookingDraftInput,
  now = new Date(),
  options: {
    previewAgePricing?: boolean;
  } = {}
): BookingDraftResult {

  const errors: DraftError[] = [];

  const addError = (
    field: string,
    code: string
  ) => {

    errors.push({
      field,
      code
    });
  };

  const result: BookingDraftResult = {
    valid: false,
    status: "invalid",
    errors,
    quotation: null,
    draft: null,

    manualApprovalRequired: true,
    paymentDueNow: false,
    canSubmit: false,
    canReserve: false,
    canPay: false
  };

  if (
    !input ||
    !input.customer ||
    !input.accommodation ||
    !input.experience
  ) {

    addError(
      "draft",
      "invalid_structure"
    );

    return result;
  }

  const policy = dependencies.checkout;

  if (
    !policy.customer.guestCheckoutEnabled
  ) {

    addError(
      "customer",
      "guest_checkout_unavailable"
    );
  }

  const customer = {
    firstName: clean(
      input.customer.firstName
    ),

    lastName: clean(
      input.customer.lastName
    ),

    email: clean(
      input.customer.email
    ),

    phone: normalizePhone(
      clean(input.customer.phone)
    ),

    country: clean(
      input.customer.country
    ),

    specialRequests: clean(
      input.customer.specialRequests
    )
  };

  const accommodation = {
    hotelName: clean(
      input.accommodation.hotelName
    ),

    roomNumber: clean(
      input.accommodation.roomNumber
    )
  };

  if (!validName(customer.firstName)) {
    addError(
      "customer.firstName",
      "invalid_first_name"
    );
  }

  if (!validName(customer.lastName)) {
    addError(
      "customer.lastName",
      "invalid_last_name"
    );
  }

  if (!validEmail(customer.email)) {
    addError(
      "customer.email",
      "invalid_email"
    );
  }

  if (!validPhone(customer.phone)) {
    addError(
      "customer.phone",
      "invalid_international_phone"
    );
  }

  if (customer.country.length > 100) {
    addError(
      "customer.country",
      "country_too_long"
    );
  }

  if (
    customer.specialRequests.length > 2000
  ) {
    addError(
      "customer.specialRequests",
      "special_requests_too_long"
    );
  }

  if (
    policy.pickup
      .hotelNameRequiredWhenPickupApplies &&
    !accommodation.hotelName
  ) {
    addError(
      "accommodation.hotelName",
      "hotel_required"
    );
  }

  if (
    accommodation.hotelName.length > 200 ||
    /[\p{Cc}<>]/u.test(
      accommodation.hotelName
    )
  ) {
    addError(
      "accommodation.hotelName",
      "invalid_hotel_name"
    );
  }

  if (
    policy.pickup.roomNumberRequired &&
    !accommodation.roomNumber
  ) {
    addError(
      "accommodation.roomNumber",
      "room_number_required"
    );
  }

  if (
    accommodation.roomNumber.length > 30 ||
    /[\p{Cc}<>]/u.test(
      accommodation.roomNumber
    )
  ) {
    addError(
      "accommodation.roomNumber",
      "invalid_room_number"
    );
  }

  if (
    input.paymentPreference === "online"
  ) {

    if (
      !policy.payment.online.enabled ||
      !policy.payment.online.collectAfterApproval
    ) {
      addError(
        "paymentPreference",
        "online_payment_unavailable"
      );
    }

  } else if (
    input.paymentPreference === "cash"
  ) {

    if (
      !policy.payment.cash.enabled ||
      !policy.payment.cash.collectOnExperienceDay
    ) {
      addError(
        "paymentPreference",
        "cash_payment_unavailable"
      );
    }

  } else {

    addError(
      "paymentPreference",
      "invalid_payment_preference"
    );
  }

  if (
    input.language !== "en" &&
    input.language !== "de"
  ) {
    addError(
      "language",
      "unsupported_language"
    );
  }

  if (input.termsAccepted !== true) {
    addError(
      "termsAccepted",
      "terms_acceptance_required"
    );
  }

  if (
    input.privacyAcknowledged !== true
  ) {
    addError(
      "privacyAcknowledged",
      "privacy_acknowledgement_required"
    );
  }

  const quotation = calculateCheckout(
    dependencies,
    input.experience,
    now,
    {
      previewAgePricing:
        options.previewAgePricing === true
    }
  );

  result.quotation = quotation;

  if (quotation.status === "invalid") {
    addError(
      "experience",
      "invalid_quotation"
    );
  }

  if (
    quotation.pickup?.hotelNameRequired &&
    !accommodation.hotelName &&
    !errors.some(
      error =>
        error.field ===
        "accommodation.hotelName"
    )
  ) {
    addError(
      "accommodation.hotelName",
      "hotel_required"
    );
  }

  if (
    quotation.pickup?.roomNumberRequired &&
    !accommodation.roomNumber &&
    !errors.some(
      error =>
        error.field ===
        "accommodation.roomNumber"
    )
  ) {
    addError(
      "accommodation.roomNumber",
      "room_number_required"
    );
  }

  if (errors.length > 0) {
    return result;
  }

  return {
    ...result,

    valid: true,

    status:
      quotation.status === "inquiry"
        ? "inquiry-review"
        : "ready-for-review",

    draft: {
      experience: structuredClone(
        input.experience
      ),

      customer,
      accommodation,

      paymentPreference:
        input.paymentPreference,

      language:
        input.language,

      termsAccepted: true,
      privacyAcknowledged: true
    }
  };
}
