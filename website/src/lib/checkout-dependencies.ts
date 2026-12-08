import { rates as releasedRates } from "../data/catalog-release.ts";
import type { CheckoutDependencies } from "./booking-checkout.ts";

import checkout from "../data/checkout-config.json" with { type: "json" };
import policies from "../data/booking-policies.json" with { type: "json" };
import tours from "../data/booking-config.json" with { type: "json" };
import pickup from "../data/pickup-config.json" with { type: "json" };
import extras from "../data/extras-config.json" with { type: "json" };
import promotions from "../data/promotions-config.json" with { type: "json" };

import participantAges from "../data/participant-age-config.json" with { type: "json" };
import ageExtras from "../data/age-pricing-config.json" with { type: "json" };

export const checkoutDependencies = {
  catalogRates: releasedRates,
  checkout,
  policies,
  tours,
  pickup,
  extras,
  promotions,
  participantAges,
  ageExtras
} as unknown as CheckoutDependencies;
