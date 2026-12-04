import {
  getMinimumAdults,
  type ParticipantConfig
} from "./booking-participants.ts";

export interface Participants {
  adults: number;
  children: number;
  infants: number;
}

export interface Rates {
  adultPrice: number | null;
  childPrice: number | null;
  infantPrice: number | null;
}

export interface PrivateTier extends Rates {
  minAdults: number;
  maxAdults: number;
  maximumChildren?: number;
  maximumInfants?: number;
}

export interface BookingConfig extends ParticipantConfig {
  currency: string | null;
  bookingEnabled: boolean;
  private: {
    enabled: boolean;
    minimumGuests: number | null;
    maximumGuests: number | null;
    pricingBasis?: "adults" | "payingGuests" | "allGuests";
    pricingTiers: PrivateTier[];
  };
  shared: Rates & {
    enabled: boolean;
    minimumGuests?: number | null;
    maximumGuests?: number | null;
  };
}

export function calculatePrice(
  config: BookingConfig,
  mode: "private" | "shared",
  guests: Participants
) {
  const { adults, children, infants } = guests;
  const totalGuests = adults + children + infants;

  const fail = (error: string) => ({
    valid: false as const,
    error
  });

  if (
    ![adults, children, infants].every(
      n => Number.isSafeInteger(n) && n >= 0
    )
  ) {
    return fail("Invalid participant count");
  }

  const minimumAdults = getMinimumAdults(config);

  if (adults < minimumAdults) {
    return fail(
      minimumAdults === 1
        ? "At least one adult is required"
        : `At least ${minimumAdults} adults are required`
    );
  }

  if (
    children > 0 &&
    config.participantRules?.childrenAllowed === false
  ) {
    return fail("Children are not permitted");
  }

  if (
    infants > 0 &&
    config.participantRules?.infantsAllowed === false
  ) {
    return fail("Infants are not permitted");
  }

  const option = config[mode];

  if (!option.enabled) {
    return fail("Booking option unavailable");
  }

  if (
    option.minimumGuests != null &&
    totalGuests < option.minimumGuests
  ) {
    return fail("Minimum group size not reached");
  }

  if (
    option.maximumGuests != null &&
    totalGuests > option.maximumGuests
  ) {
    return fail("Maximum capacity exceeded");
  }

  const pricingBasis = config.private.pricingBasis ?? "adults";

  const tierGuestCount =
    pricingBasis === "payingGuests"
      ? adults + children
      : pricingBasis === "allGuests"
        ? totalGuests
        : adults;

  const rates = mode === "private"
    ? config.private.pricingTiers.find(
        tier =>
          tierGuestCount >= tier.minAdults &&
          tierGuestCount <= tier.maxAdults
      )
    : config.shared;

  if (!rates) {
    return fail("No matching pricing tier");
  }

  if (mode === "private") {
    const tier = rates as PrivateTier;

    if (
      tier.maximumChildren != null &&
      children > tier.maximumChildren
    ) {
      return fail("Maximum children exceeded");
    }

    if (
      tier.maximumInfants != null &&
      infants > tier.maximumInfants
    ) {
      return fail("Maximum infants exceeded");
    }
  }

  const groups = [
    [adults, rates.adultPrice],
    [children, rates.childPrice],
    [infants, rates.infantPrice]
  ] as const;

  let totalCents = 0;

  for (const [count, rate] of groups) {
    if (count === 0) continue;

    if (
      rate == null ||
      !Number.isFinite(rate) ||
      rate < 0
    ) {
      return fail("Participant price unavailable");
    }

    totalCents += count * Math.round(rate * 100);
  }

  return {
    valid: true as const,
    mode,
    currency: config.currency,
    bookingEnabled: config.bookingEnabled,
    totalGuests,
    adultPrice: rates.adultPrice,
    childPrice: rates.childPrice,
    infantPrice: rates.infantPrice,
    total: totalCents / 100
  };
}
