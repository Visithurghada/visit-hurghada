export interface AgePriceBand {
  id: string;
  minimumAge: number;
  maximumAge: number;
  unitPrice: number;
}

export interface AgePricingConfig {
  currency: string;
  minimumAge: number;
  maximumAge: number;
  minimumParticipants: number;
  maximumParticipants: number;
  minimumAdults: number;
  bands: AgePriceBand[];
}

export interface AgePricingLine {
  id: string;
  minimumAge: number;
  maximumAge: number;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface AgePricingResult {
  valid: boolean;
  reason: string;
  currency: string;
  participantCount: number;
  lines: AgePricingLine[];
  total: number | null;
}

export function calculateAgePricing(
  config: AgePricingConfig,
  ages: number[]
): AgePricingResult {

  const fail = (reason: string): AgePricingResult => ({
    valid: false,
    reason,
    currency: config.currency,
    participantCount: Array.isArray(ages) ? ages.length : 0,
    lines: [],
    total: null
  });

  if (config.currency !== "EUR") {
    return fail("Unsupported currency");
  }

  const limits = [
    config.minimumAge,
    config.maximumAge,
    config.minimumParticipants,
    config.maximumParticipants,
    config.minimumAdults
  ];

  if (
    !limits.every(n => Number.isSafeInteger(n) && n >= 0) ||
    config.maximumAge > 120 ||
    config.minimumAge > config.maximumAge ||
    config.minimumParticipants < 1 ||
    config.maximumParticipants < config.minimumParticipants ||
    config.minimumAdults > config.maximumParticipants
  ) {
    return fail("Invalid pricing configuration");
  }

  if (!Array.isArray(ages)) {
    return fail("Participant ages required");
  }

  for (let index = 0; index < ages.length; index++) {
    if (!Object.hasOwn(ages, index)) {
      return fail("Missing participant age");
    }
  }

  if (
    ages.length < config.minimumParticipants ||
    ages.length > config.maximumParticipants
  ) {
    return fail("Invalid participant count");
  }

  if (
    !ages.every(age =>
      Number.isSafeInteger(age) &&
      age >= config.minimumAge &&
      age <= config.maximumAge
    )
  ) {
    return fail("Invalid participant age");
  }

  if (
    ages.filter(age => age >= 18).length <
    config.minimumAdults
  ) {
    return fail("Minimum adult requirement not met");
  }

  if (
    !Array.isArray(config.bands) ||
    config.bands.length === 0
  ) {
    return fail("Age pricing bands required");
  }

  const ids = new Set<string>();

  for (const band of config.bands) {

    if (
      !band ||
      typeof band.id !== "string" ||
      !band.id.trim() ||
      ids.has(band.id)
    ) {
      return fail("Invalid or duplicate age band ID");
    }

    ids.add(band.id);

    if (
      !Number.isSafeInteger(band.minimumAge) ||
      !Number.isSafeInteger(band.maximumAge) ||
      band.minimumAge < config.minimumAge ||
      band.maximumAge > config.maximumAge ||
      band.maximumAge < band.minimumAge
    ) {
      return fail("Invalid age band");
    }

    const cents = Math.round(band.unitPrice * 100);

    if (
      !Number.isFinite(band.unitPrice) ||
      band.unitPrice < 0 ||
      !Number.isSafeInteger(cents) ||
      Math.abs(band.unitPrice * 100 - cents) > 0.000001
    ) {
      return fail("Invalid age band price");
    }
  }

  for (
    let age = config.minimumAge;
    age <= config.maximumAge;
    age++
  ) {

    const matches = config.bands.filter(
      band =>
        age >= band.minimumAge &&
        age <= band.maximumAge
    );

    if (matches.length !== 1) {
      return fail("Missing or overlapping age bands");
    }
  }

  const lines: AgePricingLine[] = [];

  let totalCents = 0;

  for (const band of config.bands) {

    const quantity = ages.filter(
      age =>
        age >= band.minimumAge &&
        age <= band.maximumAge
    ).length;

    if (quantity === 0) continue;

    const unitCents = Math.round(band.unitPrice * 100);
    const subtotalCents = quantity * unitCents;

    if (
      !Number.isSafeInteger(subtotalCents) ||
      !Number.isSafeInteger(totalCents + subtotalCents)
    ) {
      return fail("Price exceeds supported limits");
    }

    totalCents += subtotalCents;

    lines.push({
      id: band.id,
      minimumAge: band.minimumAge,
      maximumAge: band.maximumAge,
      quantity,
      unitPrice: unitCents / 100,
      subtotal: subtotalCents / 100
    });
  }

  return {
    valid: true,
    reason: "Age-based pricing calculated",
    currency: config.currency,
    participantCount: ages.length,
    lines,
    total: totalCents / 100
  };
}
