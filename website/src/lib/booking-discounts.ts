export type DiscountType =
  | "percentage"
  | "fixed";

export interface Promotion {
  code: string;
  enabled: boolean;
  confirmed: boolean;
  type: DiscountType;
  value: number;
  startsAt?: string;
  expiresAt?: string;
  minimumTourSubtotal?: number;
  maximumDiscount?: number;
  allowedTourIds?: string[];
  allowedModes?: ("private" | "shared")[];
}

export interface PromotionsConfig {
  enabled: boolean;
  currency: string;
  codes: Promotion[];
}

export interface DiscountInput {
  code?: string | null;
  tourId: string;
  mode: "private" | "shared";
  tourSubtotal: number;
  now?: Date;
}

export interface DiscountResult {
  valid: boolean;
  status: "none" | "applied" | "invalid";
  reason: string;
  currency: "EUR";
  code: string | null;
  type: DiscountType | null;
  tourSubtotal: number;
  discount: number | null;
  discountedTourSubtotal: number | null;
}

function toCents(value: number): number | null {
  if (!Number.isFinite(value) || value < 0) {
    return null;
  }

  const cents = Math.round(value * 100);

  if (
    !Number.isSafeInteger(cents) ||
    Math.abs(value * 100 - cents) > 0.000001
  ) {
    return null;
  }

  return cents;
}

function normalizeCode(code: string): string {
  return code.trim().toUpperCase();
}

function validCode(code: string): boolean {
  return /^[A-Z0-9_-]{1,64}$/.test(code);
}

function parseTimestamp(value: string): number | null {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/
      .test(value)
  ) {
    return null;
  }

  const timestamp = Date.parse(value);

  if (!Number.isFinite(timestamp)) {
    return null;
  }

  const canonical = value.includes(".")
    ? value
    : value.replace("Z", ".000Z");

  if (new Date(timestamp).toISOString() !== canonical) {
    return null;
  }

  return timestamp;
}

export function calculateDiscount(
  config: PromotionsConfig | undefined,
  input: DiscountInput
): DiscountResult {

  const result = (
    status: DiscountResult["status"],
    reason: string,
    values: Partial<DiscountResult> = {}
  ): DiscountResult => ({
    valid: status !== "invalid",
    status,
    reason,
    currency: "EUR",
    code: null,
    type: null,
    tourSubtotal: input.tourSubtotal,
    discount: null,
    discountedTourSubtotal: null,
    ...values
  });

  const subtotalCents = toCents(
    input.tourSubtotal
  );

  if (subtotalCents === null) {
    return result(
      "invalid",
      "Invalid tour subtotal"
    );
  }

  if (
    typeof input.tourId !== "string" ||
    input.tourId.trim() === ""
  ) {
    return result("invalid", "Invalid tour ID");
  }

  if (
    input.mode !== "private" &&
    input.mode !== "shared"
  ) {
    return result("invalid", "Invalid booking mode");
  }

  if (
    input.code !== undefined &&
    input.code !== null &&
    typeof input.code !== "string"
  ) {
    return result("invalid", "Invalid promotional code");
  }

  const code = normalizeCode(
    input.code ?? ""
  );

  if (!code) {
    return result(
      "none",
      "No promotional code selected",
      {
        discount: 0,
        discountedTourSubtotal:
          subtotalCents / 100
      }
    );
  }

  if (!validCode(code)) {
    return result(
      "invalid",
      "Invalid promotional code format"
    );
  }

  if (!config || config.enabled !== true) {
    return result(
      "invalid",
      "Promotional codes are unavailable"
    );
  }

  if (
    config.currency !== "EUR" ||
    !Array.isArray(config.codes)
  ) {
    return result(
      "invalid",
      "Invalid promotions configuration"
    );
  }

  const catalogueCodes: string[] = [];

  for (const promotion of config.codes) {

    if (
      !promotion ||
      typeof promotion.code !== "string" ||
      !validCode(normalizeCode(promotion.code))
    ) {
      return result(
        "invalid",
        "Invalid promotions catalogue"
      );
    }

    catalogueCodes.push(
      normalizeCode(promotion.code)
    );
  }

  if (
    new Set(catalogueCodes).size !==
    catalogueCodes.length
  ) {
    return result(
      "invalid",
      "Duplicate promotional codes"
    );
  }

  const promotion = config.codes.find(
    entry => normalizeCode(entry.code) === code
  );

  if (
    !promotion ||
    promotion.enabled !== true ||
    promotion.confirmed !== true
  ) {
    return result(
      "invalid",
      "Promotional code unavailable"
    );
  }

  const now = input.now ?? new Date();

  if (
    !(now instanceof Date) ||
    !Number.isFinite(now.getTime())
  ) {
    return result(
      "invalid",
      "Invalid calculation date"
    );
  }

  const startsAt =
    promotion.startsAt === undefined
      ? null
      : parseTimestamp(promotion.startsAt);

  const expiresAt =
    promotion.expiresAt === undefined
      ? null
      : parseTimestamp(promotion.expiresAt);

  if (
    (promotion.startsAt !== undefined &&
      startsAt === null) ||
    (promotion.expiresAt !== undefined &&
      expiresAt === null) ||
    (startsAt !== null &&
      expiresAt !== null &&
      expiresAt <= startsAt)
  ) {
    return result(
      "invalid",
      "Invalid promotional validity period"
    );
  }

  if (
    startsAt !== null &&
    now.getTime() < startsAt
  ) {
    return result(
      "invalid",
      "Promotional code is not yet active"
    );
  }

  if (
    expiresAt !== null &&
    now.getTime() >= expiresAt
  ) {
    return result(
      "invalid",
      "Promotional code has expired"
    );
  }

  if (promotion.allowedTourIds !== undefined) {

    if (
      !Array.isArray(promotion.allowedTourIds) ||
      !promotion.allowedTourIds.every(
        id => typeof id === "string"
      )
    ) {
      return result(
        "invalid",
        "Invalid promotional tour restrictions"
      );
    }

    if (
      !promotion.allowedTourIds.includes(
        input.tourId
      )
    ) {
      return result(
        "invalid",
        "Promotion unavailable for this tour"
      );
    }
  }

  if (promotion.allowedModes !== undefined) {

    if (
      !Array.isArray(promotion.allowedModes) ||
      !promotion.allowedModes.every(
        mode => mode === "private" ||
          mode === "shared"
      )
    ) {
      return result(
        "invalid",
        "Invalid promotional mode restrictions"
      );
    }

    if (
      !promotion.allowedModes.includes(input.mode)
    ) {
      return result(
        "invalid",
        "Promotion unavailable for this booking mode"
      );
    }
  }

  const minimumCents = toCents(
    promotion.minimumTourSubtotal ?? 0
  );

  if (minimumCents === null) {
    return result(
      "invalid",
      "Invalid minimum booking value"
    );
  }

  if (subtotalCents < minimumCents) {
    return result(
      "invalid",
      "Minimum booking value not reached"
    );
  }

  let discountCents: number;

  if (promotion.type === "percentage") {

    const basisPoints = toCents(promotion.value);

    if (
      basisPoints === null ||
      basisPoints <= 0 ||
      basisPoints > 10000
    ) {
      return result(
        "invalid",
        "Invalid percentage discount"
      );
    }

    discountCents = Number(
      (
        BigInt(subtotalCents) *
        BigInt(basisPoints) +
        5000n
      ) / 10000n
    );

  } else if (promotion.type === "fixed") {

    const fixedCents = toCents(
      promotion.value
    );

    if (
      fixedCents === null ||
      fixedCents <= 0
    ) {
      return result(
        "invalid",
        "Invalid fixed discount"
      );
    }

    discountCents = fixedCents;

  } else {

    return result(
      "invalid",
      "Unsupported promotional discount type"
    );
  }

  if (promotion.maximumDiscount !== undefined) {

    const maximumCents = toCents(
      promotion.maximumDiscount
    );

    if (maximumCents === null) {
      return result(
        "invalid",
        "Invalid maximum discount"
      );
    }

    discountCents = Math.min(
      discountCents,
      maximumCents
    );
  }

  discountCents = Math.min(
    subtotalCents,
    discountCents
  );

  return result(
    "applied",
    "Promotional discount applied",
    {
      code,
      type: promotion.type,
      discount: discountCents / 100,
      discountedTourSubtotal:
        (subtotalCents - discountCents) / 100
    }
  );
}
