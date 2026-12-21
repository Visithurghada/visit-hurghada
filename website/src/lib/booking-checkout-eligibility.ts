import {
  calculatePrice,
  type BookingConfig,
  type Participants
} from './booking-pricing.ts';

import {
  checkAvailability,
  type AvailabilityConfig,
  type BookingPolicies
} from './booking-availability.ts';

import {
  buildPriceBreakdown
} from './booking-price-breakdown.ts';

import {
  getMinimumAdults
} from './booking-participants.ts';

import {
  isValidExperienceId
} from './experience-id.ts';

import liveaboard from '../data/liveaboard-config.json' with { type: 'json' };

// The stable product identity is protected even if a future catalog revision
// accidentally enables booking; newly tagged Liveaboard products are excluded too.
export function isSeparateLiveaboard(tourId: string, config?: Pick<AvailabilityConfig, 'bookingModule'>) {
  return tourId === liveaboard.experienceId || config?.bookingModule === 'liveaboard';
}

interface CheckoutEligibilityInput {
  tourId: string;
  mode: string;
  date: string;
  departure: string | null;
  participants: Participants;
  currency: string;
}

export function createEligibleCheckoutSelection(
  config: BookingConfig & AvailabilityConfig,
  policies: BookingPolicies,
  input: CheckoutEligibilityInput,
  now = new Date()
) {
  try {

    if (
      !config ||
      !input ||
      !isValidExperienceId(input.tourId) ||
      isSeparateLiveaboard(input.tourId, config) ||
      config.inquiryOnly === true ||
      !Number.isFinite(now.getTime()) ||
      !['EUR', 'USD', 'GBP'].includes(input.currency) ||
      !input.date
    ) {
      return null;
    }

    const mode = input.mode;

    if (mode !== 'private' && mode !== 'shared') {
      return null;
    }

    const participants = {
      adults: input.participants.adults,
      children: input.participants.children,
      infants: input.participants.infants
    };

    if (
      !Object.values(participants).every(
        count =>
          Number.isSafeInteger(count) &&
          count >= 0
      ) ||
      participants.adults < getMinimumAdults(config)
    ) {
      return null;
    }

    const price = calculatePrice(
      config,
      mode,
      participants
    );

    if (!price.valid || price.currency !== 'EUR') {
      return null;
    }

    const availability = checkAvailability(
      config,
      policies,
      mode,
      input.date,
      input.departure || undefined,
      now
    );

    if (
      !['scheduled', 'inquiry'].includes(
        availability.status
      )
    ) {
      return null;
    }

    const breakdown = buildPriceBreakdown(
      [
        {
          category: 'adults',
          count: participants.adults,
          unitPrice: price.adultPrice
        },
        {
          category: 'children',
          count: participants.children,
          unitPrice: price.childPrice
        },
        {
          category: 'infants',
          count: participants.infants,
          unitPrice: price.infantPrice
        }
      ],
      price.total,
      input.currency
    );

    if (
      breakdown.fallback ||
      breakdown.currency !== input.currency
    ) {
      return null;
    }

    return {
      version: 1 as const,
      tourId: input.tourId,
      mode,
      date: input.date,
      departure: input.departure || null,
      participants,
      currency: input.currency,
      createdAt: now.toISOString()
    };

  } catch {
    return null;
  }
}
