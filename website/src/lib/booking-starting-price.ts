import {
  calculatePrice,
  type BookingConfig
} from './booking-pricing.ts';

import {
  getMinimumAdults,
  type ParticipantConfig
} from './booking-participants.ts';

export type StartingPriceMode = 'private' | 'shared';

export type StartingPriceConfig =
  BookingConfig &
  ParticipantConfig & {
    inquiryOnly?: boolean;
  };

export interface AdultPriceOption {
  adults: number;
  adultRate: number;
  subtotal: number;
}

export interface ModeStartingPrice {
  mode: StartingPriceMode;
  currency: string;
  startingAdultRate: number;
  adultsRequiredForStartingRate: number;
  startingRateAdultCounts: number[];
  minimumAdultOnlySubtotal: number;
  minimumSubtotalAdults: number;
  soloAdultPrice: number | null;
  minimumAdults: number;
  maximumAdults: number;
  groupDependent: boolean;
  options: AdultPriceOption[];
}

export interface ExperienceStartingPrice {
  status: 'priced' | 'inquiry' | 'unavailable';
  currency: string | null;
  startingAdultRate: number | null;
  modes: ModeStartingPrice[];
  priceGuaranteed: false;
  inventoryConfirmed: false;
}

const MAX_ENUMERATED_ADULTS = 1000;

export function getModeStartingPrice(
  config: StartingPriceConfig,
  mode: StartingPriceMode
): ModeStartingPrice | null {

  if (
    config.inquiryOnly ||
    !config.currency ||
    !config[mode].enabled
  ) {
    return null;
  }

  const minimumAdults = getMinimumAdults(config);
  const maximumAdults = config[mode].maximumGuests;

  if (
    typeof maximumAdults !== 'number' ||
    !Number.isSafeInteger(maximumAdults) ||
    maximumAdults < minimumAdults ||
    maximumAdults > MAX_ENUMERATED_ADULTS
  ) {
    return null;
  }

  const options: AdultPriceOption[] = [];

  for (
    let adults = minimumAdults;
    adults <= maximumAdults;
    adults++
  ) {

    const result = calculatePrice(
      config,
      mode,
      {
        adults,
        children: 0,
        infants: 0
      }
    );

    if (
      !result.valid ||
      result.adultPrice === null ||
      !Number.isFinite(result.adultPrice) ||
      !Number.isFinite(result.total)
    ) {
      continue;
    }

    options.push({
      adults,
      adultRate: result.adultPrice,
      subtotal: result.total
    });
  }

  if (!options.length) {
    return null;
  }

  const startingAdultRate = Math.min(
    ...options.map(option => option.adultRate)
  );

  const startingRateAdultCounts = options
    .filter(option =>
      option.adultRate === startingAdultRate
    )
    .map(option => option.adults);

  const minimumSubtotalOption = options.reduce(
    (best, option) =>
      option.subtotal < best.subtotal
        ? option
        : best
  );

  return {
    mode,
    currency: config.currency,
    startingAdultRate,
    adultsRequiredForStartingRate:
      startingRateAdultCounts[0],

    startingRateAdultCounts,

    minimumAdultOnlySubtotal:
      minimumSubtotalOption.subtotal,

    minimumSubtotalAdults:
      minimumSubtotalOption.adults,

    soloAdultPrice:
      options.find(option => option.adults === 1)
        ?.subtotal ?? null,

    minimumAdults: options[0].adults,

    maximumAdults:
      options[options.length - 1].adults,

    groupDependent:
      new Set(
        options.map(option => option.adultRate)
      ).size > 1,

    options
  };
}

export function getExperienceStartingPrice(
  config: StartingPriceConfig | null | undefined
): ExperienceStartingPrice {

  const base = {
    currency: config?.currency ?? null,
    startingAdultRate: null,
    modes: [],
    priceGuaranteed: false as const,
    inventoryConfirmed: false as const
  };

  if (!config) {
    return {
      ...base,
      status: 'unavailable'
    };
  }

  if (config.inquiryOnly) {
    return {
      ...base,
      status: 'inquiry'
    };
  }

  const modes = (
    ['private', 'shared'] as const
  )
    .map(mode => getModeStartingPrice(config, mode))
    .filter(
      (mode): mode is ModeStartingPrice =>
        mode !== null
    );

  if (!modes.length) {
    return {
      ...base,
      status: 'unavailable'
    };
  }

  return {
    ...base,
    status: 'priced',
    startingAdultRate: Math.min(
      ...modes.map(mode => mode.startingAdultRate)
    ),
    modes
  };
}
