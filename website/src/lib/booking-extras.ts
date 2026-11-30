import type {
  Participants
} from "./booking-pricing.ts";

export type ExtraPricingModel =
  | "per-booking"
  | "per-person"
  | "per-adult"
  | "per-child"
  | "per-infant"
  | "per-unit";

export interface ExtraItem {
  id: string;
  name: string;
  enabled: boolean;
  confirmed: boolean;
  pricingModel: ExtraPricingModel;
  unitPrice: number;
  minimumQuantity?: number;
  maximumQuantity?: number;
  allowedModes?: ("private" | "shared")[];
}

export interface TourExtrasConfig {
  enabled: boolean;
  currency: string;
  items: ExtraItem[];
}

export interface ExtraSelection {
  id: string;
  quantity?: number;
}

export interface ExtraLine {
  id: string;
  name: string;
  pricingModel: ExtraPricingModel;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface ExtrasResult {
  valid: boolean;
  status: "priced" | "invalid" | "inquiry";
  reason: string;
  currency: string;
  lines: ExtraLine[];
  total: number | null;
}

function toCents(value: number): number | null {
  if (!Number.isFinite(value) || value < 0) {
    return null;
  }

  const cents = Math.round(value * 100);

  if (!Number.isSafeInteger(cents)) {
    return null;
  }

  if (Math.abs(value * 100 - cents) > 0.000001) {
    return null;
  }

  return cents;
}

export function calculateExtras(
  config: TourExtrasConfig | undefined,
  mode: "private" | "shared",
  participants: Participants,
  selections: ExtraSelection[]
): ExtrasResult {

  const result = (
    status: ExtrasResult["status"],
    reason: string,
    lines: ExtraLine[] = [],
    total: number | null = null
  ): ExtrasResult => ({
    valid: status === "priced",
    status,
    reason,
    currency: "EUR",
    lines,
    total
  });

  if (mode !== "private" && mode !== "shared") {
    return result("invalid", "Invalid booking mode");
  }

  const counts = [
    participants.adults,
    participants.children,
    participants.infants
  ];

  if (
    !counts.every(
      count =>
        Number.isSafeInteger(count) &&
        count >= 0
    ) ||
    participants.adults < 1
  ) {
    return result("invalid", "Invalid participants");
  }

  const totalGuests = counts.reduce(
    (sum, count) => sum + count,
    0
  );

  if (!Number.isSafeInteger(totalGuests)) {
    return result("invalid", "Invalid group size");
  }

  if (!Array.isArray(selections)) {
    return result("invalid", "Invalid extras selection");
  }

  if (selections.length === 0) {
    return result(
      "priced",
      "No additional services selected",
      [],
      0
    );
  }

  if (!config || !config.enabled) {
    return result(
      "invalid",
      "Additional services are unavailable"
    );
  }

  if (config.currency !== "EUR") {
    return result(
      "inquiry",
      "Unsupported extras currency"
    );
  }

  if (!Array.isArray(config.items)) {
    return result(
      "invalid",
      "Invalid extras catalogue"
    );
  }

  const catalogueIds = config.items.map(
    item => item.id
  );

  if (
    new Set(catalogueIds).size !==
    catalogueIds.length
  ) {
    return result(
      "invalid",
      "Duplicate extras catalogue IDs"
    );
  }

  const seen = new Set<string>();
  const lines: ExtraLine[] = [];

  let totalCents = 0;

  for (const selection of selections) {

    if (
      !selection ||
      typeof selection.id !== "string" ||
      selection.id.trim() === ""
    ) {
      return result(
        "invalid",
        "Invalid additional service ID"
      );
    }

    if (seen.has(selection.id)) {
      return result(
        "invalid",
        "Duplicate additional service selection"
      );
    }

    seen.add(selection.id);

    const item = config.items.find(
      entry => entry.id === selection.id
    );

    if (!item || !item.enabled) {
      return result(
        "invalid",
        "Additional service unavailable"
      );
    }

    if (!item.confirmed) {
      return result(
        "inquiry",
        "Additional service requires confirmation"
      );
    }

    if (
      item.allowedModes &&
      !item.allowedModes.includes(mode)
    ) {
      return result(
        "invalid",
        "Additional service unavailable for this mode"
      );
    }

    const unitCents = toCents(item.unitPrice);

    if (unitCents === null) {
      return result(
        "invalid",
        "Invalid additional service price"
      );
    }

    let quantity: number;

    switch (item.pricingModel) {

      case "per-booking":
        quantity = 1;
        break;

      case "per-person":
        quantity = totalGuests;
        break;

      case "per-adult":
        quantity = participants.adults;
        break;

      case "per-child":
        quantity = participants.children;
        break;

      case "per-infant":
        quantity = participants.infants;
        break;

      case "per-unit":
        quantity = selection.quantity ?? 1;
        break;

      default:
        return result(
          "invalid",
          "Unsupported extras pricing model"
        );
    }

    if (
      item.pricingModel !== "per-unit" &&
      selection.quantity !== undefined &&
      selection.quantity !== quantity
    ) {
      return result(
        "invalid",
        "Quantity does not match pricing model"
      );
    }

    const minimum = item.minimumQuantity ?? 1;

    const maximum =
      item.maximumQuantity ??
      Number.MAX_SAFE_INTEGER;

    if (
      !Number.isSafeInteger(minimum) ||
      !Number.isSafeInteger(maximum) ||
      minimum < 1 ||
      maximum < minimum
    ) {
      return result(
        "invalid",
        "Invalid additional service quantity limits"
      );
    }

    if (
      !Number.isSafeInteger(quantity) ||
      quantity < minimum ||
      quantity > maximum
    ) {
      return result(
        "invalid",
        "Invalid additional service quantity"
      );
    }

    const subtotalCents =
      unitCents * quantity;

    if (
      !Number.isSafeInteger(subtotalCents) ||
      !Number.isSafeInteger(
        totalCents + subtotalCents
      )
    ) {
      return result(
        "invalid",
        "Additional service amount exceeds limits"
      );
    }

    totalCents += subtotalCents;

    lines.push({
      id: item.id,
      name: item.name,
      pricingModel: item.pricingModel,
      quantity,
      unitPrice: unitCents / 100,
      subtotal: subtotalCents / 100
    });
  }

  return result(
    "priced",
    "Additional services calculated",
    lines,
    totalCents / 100
  );
}
