import {
  calculateAgePricing,
  type AgePricingConfig,
  type AgePricingLine
} from "./booking-age-pricing.ts";

import {
  validateParticipantAges,
  type ParticipantAgePolicy
} from "./booking-participant-ages.ts";

import type {
  Participants
} from "./booking-pricing.ts";

export interface AgeExtraItem {
  id: string;
  confirmed: boolean;
  enabled: boolean;
  optional: boolean;
  pricingModel: string;
  selectionScope: string;
  allowedModes: string[];
  duplicateSelectionAllowed: boolean;
  serverValidationRequired: boolean;
  ageReference: string;
  pricing: AgePricingConfig;
}

export interface AgeExtrasConfig {
  enabled: boolean;
  items: AgeExtraItem[];
}

export interface AgeExtraSelection {
  id: string;
  quantity?: number;
}

export interface AgeExtraLine {
  id: string;
  quantity: number;
  breakdown: AgePricingLine[];
  subtotal: number;
}

export interface AgeExtrasResult {
  valid: boolean;
  reason: string;
  currency: "EUR";
  lines: AgeExtraLine[];
  total: number | null;
  serverValidationRequired: true;
  canReserve: false;
  canPay: false;
}

export function calculateAgeExtras(
  config: AgeExtrasConfig,
  policy: ParticipantAgePolicy,
  mode: "private" | "shared",
  participants: Participants,
  ages: unknown,
  selections: AgeExtraSelection[],
  options: {
    preview?: boolean;
  } = {}
): AgeExtrasResult {

  const fail = (
    reason: string
  ): AgeExtrasResult => ({
    valid: false,
    reason,
    currency: "EUR",
    lines: [],
    total: null,
    serverValidationRequired: true,
    canReserve: false,
    canPay: false
  });

  if (
    !config ||
    !Array.isArray(config.items) ||
    !Array.isArray(selections)
  ) {
    return fail("Invalid age extras configuration");
  }

  if (mode !== "private" && mode !== "shared") {
    return fail("Invalid booking mode");
  }

  if (
    config.enabled !== true &&
    options.preview !== true
  ) {
    return fail("Age-dependent extras unavailable");
  }

  const validated = validateParticipantAges(
    policy,
    participants,
    ages
  );

  if (!validated.valid) {
    return fail(validated.reason);
  }

  const items = new Map<string, AgeExtraItem>();

  for (const item of config.items) {

    if (
      !item ||
      typeof item.id !== "string" ||
      !item.id.trim() ||
      items.has(item.id)
    ) {
      return fail("Invalid or duplicate catalogue item");
    }

    items.set(item.id, item);
  }

  const selectedIds = new Set<string>();
  const lines: AgeExtraLine[] = [];

  let totalCents = 0;

  for (const selection of selections) {

    if (
      !selection ||
      typeof selection.id !== "string" ||
      selectedIds.has(selection.id)
    ) {
      return fail("Invalid or duplicate extra selection");
    }

    selectedIds.add(selection.id);

    if (selection.quantity !== undefined) {
      return fail("Ticket quantities are calculated automatically");
    }

    const item = items.get(selection.id);

    if (!item) {
      return fail("Unknown age-dependent extra");
    }

    if (
      item.confirmed !== true ||
      (
        item.enabled !== true &&
        options.preview !== true
      ) ||
      item.optional !== true ||
      item.pricingModel !== "per-age-band" ||
      item.selectionScope !== "all-participants" ||
      item.duplicateSelectionAllowed !== false ||
      item.serverValidationRequired !== true ||
      item.ageReference !== "experience-date" ||
      !Array.isArray(item.allowedModes) ||
      !item.allowedModes.includes(mode)
    ) {
      return fail("Age-dependent extra unavailable");
    }

    const pricing = calculateAgePricing(
      item.pricing,
      validated.ages
    );

    if (
      !pricing.valid ||
      pricing.total === null ||
      pricing.currency !== "EUR"
    ) {
      return fail(pricing.reason);
    }

    const cents = Math.round(
      pricing.total * 100
    );

    if (
      !Number.isSafeInteger(cents) ||
      !Number.isSafeInteger(totalCents + cents)
    ) {
      return fail("Extra price exceeds supported limits");
    }

    totalCents += cents;

    lines.push({
      id: item.id,
      quantity: validated.ages.length,
      breakdown: pricing.lines,
      subtotal: cents / 100
    });
  }

  return {
    valid: true,
    reason: "Age-dependent extras calculated",
    currency: "EUR",
    lines,
    total: totalCents / 100,
    serverValidationRequired: true,
    canReserve: false,
    canPay: false
  };
}
