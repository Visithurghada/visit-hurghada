import type {
  CheckoutQuotation
} from "./checkout-quotation.ts";

import {
  convertPrice
} from "./currency.ts";

export function getIndicativePricing(
  quotation: CheckoutQuotation
) {

  const result = quotation.result;

  if (
    quotation.selection?.tourId !== "11917" ||
    quotation.status !== "inquiry" ||
    !quotation.canReview ||
    !result ||
    result.availability?.status !== "inquiry" ||
    !result.pricing?.valid ||
    !result.pickup?.valid ||
    !result.extras?.valid ||
    !result.ageExtras?.valid ||
    !result.discount?.valid ||
    result.taxesIncluded !== true
  ) {
    return null;
  }

  if (
    result.pricing.currency !== "EUR" ||
    result.pickup.currency !== "EUR" ||
    result.extras.currency !== "EUR" ||
    result.ageExtras.currency !== "EUR"
  ) {
    return null;
  }

  const amounts = [
    result.pricing.total,
    result.pickup.total,
    result.extras.total,
    result.ageExtras.total,
    result.discount.discount
  ];

  const cents = amounts.map(amount => {

    if (
      typeof amount !== "number" ||
      !Number.isFinite(amount) ||
      amount < 0
    ) {
      return null;
    }

    const value = Math.round(amount * 100);

    return Number.isSafeInteger(value)
      ? value
      : null;
  });

  if (cents.some(value => value === null)) {
    return null;
  }

  const [
    transport,
    pickup,
    extras,
    admission,
    discount
  ] = cents as number[];

  const gross = transport + pickup + extras + admission;
  const total = gross - discount;

  if (
    !Number.isSafeInteger(gross) ||
    !Number.isSafeInteger(total) ||
    discount > transport ||
    total < 0
  ) {
    return null;
  }

  const conversion = convertPrice(
    total / 100,
    result.requestedCurrency
  );

  return {
    currency: "EUR",
    transport: transport / 100,
    pickup: pickup / 100,
    extras: extras / 100,
    admission: admission / 100,
    discount: discount / 100,
    total: total / 100,

    admissionSelected:
      result.ageExtras.lines.length > 0,

    admissionLines:
      result.ageExtras.lines.flatMap(
        item => item.breakdown
      ),

    convertedTotal: conversion.fallback
      ? null
      : conversion.amount,

    convertedCurrency: conversion.currency,

    indicative: true as const,
    priceGuaranteed: false as const,
    canReserve: false as const,
    canPay: false as const
  };
}
