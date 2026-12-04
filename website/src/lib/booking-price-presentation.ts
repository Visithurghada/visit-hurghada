import type {
  ModeStartingPrice
} from './booking-starting-price.ts';

import {
  convertPrice,
  formatPrice
} from './currency.ts';

export type PricingLanguage = 'en' | 'de';

export function formatAdultCounts(
  counts: number[]
): string {

  if (!counts.length) return '';

  const consecutive = counts.every(
    (count, index) =>
      index === 0 ||
      count === counts[index - 1] + 1
  );

  if (consecutive && counts.length > 1) {
    return `${counts[0]}–${counts[counts.length - 1]}`;
  }

  return counts.join(', ');
}

export function getStartingPricePresentation(
  pricing: ModeStartingPrice,
  language: PricingLanguage,
  requestedCurrency: string
) {

  const validMoney = (value: unknown): value is number =>
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0 &&
    Number.isSafeInteger(Math.round(value * 100)) &&
    Math.abs(value * 100 - Math.round(value * 100)) <= 0.000001;

  const validCount = (value: unknown): value is number =>
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 1 &&
    value <= 1000;

  if (
    !pricing ||
    !['private', 'shared'].includes(pricing.mode) ||
    pricing.currency !== 'EUR' ||
    !validMoney(pricing.startingAdultRate) ||
    !validMoney(pricing.minimumAdultOnlySubtotal) ||
    !validCount(pricing.minimumAdults) ||
    !validCount(pricing.maximumAdults) ||
    pricing.minimumAdults > pricing.maximumAdults ||
    !validCount(pricing.minimumSubtotalAdults) ||
    pricing.minimumSubtotalAdults < pricing.minimumAdults ||
    pricing.minimumSubtotalAdults > pricing.maximumAdults ||
    typeof pricing.groupDependent !== 'boolean' ||
    !Array.isArray(pricing.startingRateAdultCounts) ||
    pricing.startingRateAdultCounts.length === 0 ||
    !pricing.startingRateAdultCounts.every(
      (count, index, counts) =>
        validCount(count) &&
        count >= pricing.minimumAdults &&
        count <= pricing.maximumAdults &&
        (index === 0 || count > counts[index - 1])
    ) ||
    pricing.adultsRequiredForStartingRate !==
      pricing.startingRateAdultCounts[0] ||
    (
      pricing.soloAdultPrice !== null &&
      (
        !validMoney(pricing.soloAdultPrice) ||
        pricing.minimumAdults !== 1
      )
    )
  ) {
    throw new Error('Invalid starting-price data');
  }

  const de = language === 'de';

  const convert = (amount: number) =>
    pricing.currency === 'EUR'
      ? convertPrice(amount, requestedCurrency)
      : {
          amount,
          currency: pricing.currency,
          fallback: pricing.currency !== requestedCurrency
        };

  const money = (amount: number) => {

    const converted = convert(amount);

    return formatPrice(
      converted.amount,
      converted.currency,
      language
    );
  };

  const counts = formatAdultCounts(
    pricing.startingRateAdultCounts
  );

  const single =
    pricing.startingRateAdultCounts.length === 1 &&
    pricing.startingRateAdultCounts[0] === 1;

  let condition: string;

  if (pricing.groupDependent) {

    condition = de
      ? `Preis bei ${counts} ${single ? 'Erwachsenem' : 'Erwachsenen'}`
      : `Rate for ${counts} ${single ? 'adult' : 'adults'}`;

  } else {

    const minimum = pricing.minimumAdults;

    condition = de
      ? `Mindestens ${minimum} ${minimum === 1 ? 'Erwachsener' : 'Erwachsene'} bei reiner Erwachsenengruppe`
      : `Minimum ${minimum} ${minimum === 1 ? 'adult' : 'adults'} for an adult-only group`;
  }

  const converted = convert(
    pricing.startingAdultRate
  );

  return {
    amount: money(pricing.startingAdultRate),

    condition,

    minimum: (
      de
        ? 'Mindestpreis für eine reine Erwachsenengruppe: '
        : 'Minimum adult-only booking subtotal: '
    ) + money(pricing.minimumAdultOnlySubtotal),

    solo: pricing.soloAdultPrice === null
      ? null
      : (
          de
            ? 'Einzelreisender: '
            : 'Solo adult: '
        ) + money(pricing.soloAdultPrice),

    currency: converted.currency,

    fallback: converted.fallback,

    currencyNote: converted.fallback
      ? (
          de
            ? 'Originalwährung wird angezeigt.'
            : 'Original currency shown.'
        )
      : null
  };
}
