import type {
  Participants
} from "./booking-pricing.ts";

export interface ParticipantAgePolicy {
  minimumAge: number;
  maximumAge: number;
  adultAge: number;
  childMinimumAge: number;
  minimumAdults: number;
  minimumParticipants: number;
  maximumParticipants: number;
}

export interface ParticipantAgeResult {
  valid: boolean;
  reason: string;
  ages: number[];
  participants: Participants | null;
}

export function validateParticipantAges(
  policy: ParticipantAgePolicy,
  participants: Participants,
  ages: unknown
): ParticipantAgeResult {

  const fail = (
    reason: string
  ): ParticipantAgeResult => ({
    valid: false,
    reason,
    ages: [],
    participants: null
  });

  if (
    !policy ||
    ![
      policy.minimumAge,
      policy.maximumAge,
      policy.adultAge,
      policy.childMinimumAge,
      policy.minimumAdults,
      policy.minimumParticipants,
      policy.maximumParticipants
    ].every(
      value =>
        Number.isSafeInteger(value) &&
        value >= 0
    ) ||
    policy.minimumAge > policy.maximumAge ||
    policy.childMinimumAge >= policy.adultAge ||
    policy.adultAge > policy.maximumAge ||
    policy.minimumParticipants < 1 ||
    policy.minimumParticipants >
      policy.maximumParticipants ||
    policy.minimumAdults < 1 ||
    policy.minimumAdults >
      policy.maximumParticipants
  ) {
    return fail("Invalid participant age policy");
  }

  if (
    !participants ||
    ![
      participants.adults,
      participants.children,
      participants.infants
    ].every(
      count =>
        Number.isSafeInteger(count) &&
        count >= 0
    )
  ) {
    return fail("Invalid participant counts");
  }

  const total =
    participants.adults +
    participants.children +
    participants.infants;

  if (
    !Number.isSafeInteger(total) ||
    total < policy.minimumParticipants ||
    total > policy.maximumParticipants
  ) {
    return fail("Invalid group size");
  }

  if (
    !Array.isArray(ages) ||
    ages.length !== total
  ) {
    return fail("Participant ages do not match group size");
  }

  const actual: Participants = {
    adults: 0,
    children: 0,
    infants: 0
  };

  const normalized: number[] = [];

  for (let index = 0; index < ages.length; index++) {

    if (!Object.hasOwn(ages, index)) {
      return fail("Missing participant age");
    }

    const age = ages[index];

    if (
      typeof age !== "number" ||
      !Number.isSafeInteger(age) ||
      age < policy.minimumAge ||
      age > policy.maximumAge
    ) {
      return fail("Participant age outside permitted range");
    }

    normalized.push(age);

    if (age >= policy.adultAge) {
      actual.adults++;
    } else if (age >= policy.childMinimumAge) {
      actual.children++;
    } else {
      actual.infants++;
    }
  }

  if (actual.adults < policy.minimumAdults) {
    return fail("Minimum adult requirement not met");
  }

  if (
    actual.adults !== participants.adults ||
    actual.children !== participants.children ||
    actual.infants !== participants.infants
  ) {
    return fail("Participant age categories do not match");
  }

  return {
    valid: true,
    reason: "Participant ages validated",
    ages: normalized,
    participants: actual
  };
}
