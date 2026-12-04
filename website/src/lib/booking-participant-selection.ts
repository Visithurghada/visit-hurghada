import {
  calculatePrice,
  type BookingConfig,
  type Participants
} from "./booking-pricing.ts";

import {
  getMinimumAdults
} from "./booking-participants.ts";

export type ParticipantCategory = keyof Participants;

export type ParticipantMode = "private" | "shared";

export function canAdjustParticipant(
  config: BookingConfig,
  mode: ParticipantMode,
  participants: Participants,
  category: ParticipantCategory,
  step: -1 | 1
): boolean {
  const option = config[mode];

  if (!option?.enabled) return false;

  if (
    !Object.values(participants).every(
      value => Number.isSafeInteger(value) && value >= 0
    )
  ) {
    return false;
  }

  if (
    !["adults", "children", "infants"].includes(category) ||
    ![-1, 1].includes(step)
  ) {
    return false;
  }

  const next = {
    ...participants,
    [category]: participants[category] + step
  };

  const minimum =
    category === "adults"
      ? getMinimumAdults(config)
      : 0;

  if (next[category] < minimum) return false;

  // Always allow reductions above the applicable minimum.
  // This lets customers recover from invalid selections.
  if (step === -1) return true;

  const maximum = option.maximumGuests;

  if (
    typeof maximum !== "number" ||
    !Number.isSafeInteger(maximum) ||
    maximum < 1 ||
    maximum > 100
  ) {
    return false;
  }

  const total =
    next.adults + next.children + next.infants;

  if (total > maximum) return false;

  if (
    category === "children" &&
    config.participantRules?.childrenAllowed === false
  ) {
    return false;
  }

  if (
    category === "infants" &&
    config.participantRules?.infantsAllowed === false
  ) {
    return false;
  }

  // Accept an immediately valid selection.
  if (calculatePrice(config, mode, next).valid) {
    return true;
  }

  // Otherwise check whether adding more participants
  // could produce a valid group within capacity.
  for (
    let adults = Math.max(
      next.adults,
      getMinimumAdults(config)
    );
    adults <= maximum;
    adults++
  ) {
    for (
      let children = next.children;
      adults + children <= maximum;
      children++
    ) {
      for (
        let infants = next.infants;
        adults + children + infants <= maximum;
        infants++
      ) {
        const result = calculatePrice(
          config,
          mode,
          { adults, children, infants }
        );

        if (result.valid) return true;
      }
    }
  }

  return false;
}
