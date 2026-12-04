import {
  getExperienceStartingPrice
} from './booking-starting-price.ts';

import {
  getStartingPricePresentation
} from './booking-price-presentation.ts';

type PricingConfig = Parameters<
  typeof getExperienceStartingPrice
>[0];

type ModePricing = ReturnType<
  typeof getExperienceStartingPrice
>['modes'][number];

type Presentation = ReturnType<
  typeof getStartingPricePresentation
>;

interface CardPricingResult {
  status: 'priced' | 'inquiry' | 'unavailable';
  mode: ModePricing | null;
  presentation: Presentation | null;
}

export function getExperienceCardPricing(
  config: PricingConfig,
  inquiryOnly: boolean,
  language: 'en' | 'de',
  currency: string
): CardPricingResult {

  const unavailable: CardPricingResult = {
    status: 'unavailable',
    mode: null,
    presentation: null
  };

  if (inquiryOnly) {
    return {
      ...unavailable,
      status: 'inquiry'
    };
  }

  try {

    const pricing =
      getExperienceStartingPrice(config);

    if (pricing.status !== 'priced') {
      return {
        ...unavailable,
        status: pricing.status
      };
    }

    const mode = [...pricing.modes].sort(
      (a, b) =>
        a.startingAdultRate -
        b.startingAdultRate
    )[0];

    if (!mode) return unavailable;

    const presentation =
      getStartingPricePresentation(
        mode,
        language,
        currency
      );

    return {
      status: 'priced',
      mode,
      presentation
    };

  } catch {
    return unavailable;
  }
}
