import type { Participants } from "./booking-pricing.ts";

export type PickupMode = "private" | "shared";

export type PickupModel =
  | "standard"
  | "custom"
  | "included"
  | "not-offered"
  | "inquiry";

export interface ParticipantMultipliers {
  adults: number;
  children: number;
  infants: number;
}

export interface PickupZone {
  id: string;
  name: string;
  surcharge: number;
}

export interface GlobalPickupConfig {
  currency: string;
  surchargeBasis: string;
  zonePricingConfirmed: boolean;
  zones: PickupZone[];
  participantMultipliers: ParticipantMultipliers;
}

export interface PickupOverride {
  model?: PickupModel;
  allowedZones?: string[];
  customZoneRates?: Record<string, number>;
  participantMultipliers?: ParticipantMultipliers | null;
  surchargeBasis?: string;
}

export interface TourPickupConfig {
  confirmed: boolean;
  model: PickupModel;
  allowedZones: string[];
  customZoneRates: Record<string, number>;
  participantMultipliers?: ParticipantMultipliers | null;
  surchargeBasis?: string;
  modeOverrides?: Partial<
    Record<PickupMode, PickupOverride>
  >;
  hotelNameRequired?: boolean | null;
  roomNumberRequired?: boolean;
}

export type PickupStatus =
  | "priced"
  | "included"
  | "not-offered"
  | "inquiry"
  | "invalid";

export interface PickupResult {
  valid: boolean;
  status: PickupStatus;
  reason: string;
  currency: string;
  zoneId: string | null;
  zoneName: string | null;
  adultRate: number | null;
  childRate: number | null;
  infantRate: number | null;
  adultSubtotal: number | null;
  childSubtotal: number | null;
  infantSubtotal: number | null;
  total: number | null;
  hotelNameRequired: boolean;
  roomNumberRequired: boolean;
}

export function calculatePickup(
  global: GlobalPickupConfig,
  tour: TourPickupConfig | undefined,
  mode: PickupMode,
  zoneId: string | null,
  participants: Participants
): PickupResult {

  const result = (
    status: PickupStatus,
    reason: string,
    values: Partial<PickupResult> = {}
  ): PickupResult => ({
    valid: [
      "priced",
      "included",
      "not-offered"
    ].includes(status),
    status,
    reason,
    currency: global.currency,
    zoneId,
    zoneName: null,
    adultRate: null,
    childRate: null,
    infantRate: null,
    adultSubtotal: null,
    childSubtotal: null,
    infantSubtotal: null,
    total: null,
    hotelNameRequired:
      tour?.hotelNameRequired === true,
    roomNumberRequired:
      tour?.roomNumberRequired === true,
    ...values
  });

  if (mode !== "private" && mode !== "shared") {
    return result(
      "invalid",
      "Invalid booking mode"
    );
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
    participants.adults < 1 ||
    !Number.isSafeInteger(
      counts.reduce((sum, count) => sum + count, 0)
    )
  ) {
    return result(
      "invalid",
      "Invalid participant count"
    );
  }

  if (!tour || !tour.confirmed) {
    return result(
      "inquiry",
      "Pickup configuration requires confirmation"
    );
  }

  const override = tour.modeOverrides?.[mode];

  const model = override?.model ?? tour.model;

  const allowedZones =
    override?.allowedZones ?? tour.allowedZones;

  const customRates =
    override?.customZoneRates ??
    tour.customZoneRates;

  const multipliers =
    override?.participantMultipliers ??
    tour.participantMultipliers ??
    global.participantMultipliers;

  const basis =
    override?.surchargeBasis ??
    tour.surchargeBasis ??
    global.surchargeBasis;

  if (model === "inquiry") {
    return result(
      "inquiry",
      "Pickup requires individual confirmation"
    );
  }

  if (model === "not-offered") {
    return result(
      "not-offered",
      "Hotel pickup is not offered",
      {
        total: 0,
        hotelNameRequired: false,
        roomNumberRequired: false
      }
    );
  }

  if (
    !["standard", "custom", "included"].includes(model)
  ) {
    return result(
      "invalid",
      "Unsupported pickup model"
    );
  }

  if (basis !== "per-person") {
    return result(
      "inquiry",
      "Unsupported surcharge calculation basis"
    );
  }

  if (!zoneId) {
    return result(
      "inquiry",
      "Please select your pickup zone"
    );
  }

  const zone = global.zones.find(
    item => item.id === zoneId
  );

  if (!zone || !allowedZones.includes(zoneId)) {
    return result(
      "inquiry",
      "Pickup location requires confirmation"
    );
  }

  let baseRate: number;

  if (model === "included") {

    baseRate = 0;

  } else if (model === "custom") {

    if (
      !Object.prototype.hasOwnProperty.call(
        customRates,
        zoneId
      )
    ) {
      return result(
        "inquiry",
        "Custom pickup rate is not configured"
      );
    }

    baseRate = customRates[zoneId];

  } else {

    if (!global.zonePricingConfirmed) {
      return result(
        "inquiry",
        "Standard pickup rates are not confirmed"
      );
    }

    baseRate = zone.surcharge;
  }

  if (!Number.isFinite(baseRate) || baseRate < 0) {
    return result(
      "invalid",
      "Invalid pickup rate"
    );
  }

  const factors = [
    multipliers.adults,
    multipliers.children,
    multipliers.infants
  ];

  if (
    !factors.every(
      value =>
        Number.isFinite(value) &&
        value >= 0
    )
  ) {
    return result(
      "invalid",
      "Invalid participant multipliers"
    );
  }

  const adultCents = Math.round(
    baseRate * multipliers.adults * 100
  );

  const childCents = Math.round(
    baseRate * multipliers.children * 100
  );

  const infantCents = Math.round(
    baseRate * multipliers.infants * 100
  );

  const adultSubtotal =
    adultCents * participants.adults;

  const childSubtotal =
    childCents * participants.children;

  const infantSubtotal =
    infantCents * participants.infants;

  const totalCents =
    adultSubtotal +
    childSubtotal +
    infantSubtotal;

  if (
    ![
      adultCents,
      childCents,
      infantCents,
      adultSubtotal,
      childSubtotal,
      infantSubtotal,
      totalCents
    ].every(Number.isSafeInteger)
  ) {
    return result(
      "invalid",
      "Pickup amount exceeds calculation limits"
    );
  }

  return result(
    totalCents === 0 ? "included" : "priced",
    totalCents === 0
      ? "Hotel pickup included"
      : "Pickup surcharge calculated",
    {
      zoneName: zone.name,
      adultRate: adultCents / 100,
      childRate: childCents / 100,
      infantRate: infantCents / 100,
      adultSubtotal: adultSubtotal / 100,
      childSubtotal: childSubtotal / 100,
      infantSubtotal: infantSubtotal / 100,
      total: totalCents / 100
    }
  );
}
