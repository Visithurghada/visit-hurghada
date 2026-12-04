export interface ParticipantConfig {
  participantRules?: {
    minimumAdults?: number;
    childrenAllowed?: boolean;
    infantsAllowed?: boolean;
  };
}

export function getMinimumAdults(
  config: ParticipantConfig
): number {
  const minimum = config.participantRules?.minimumAdults;

  return typeof minimum === "number" &&
    Number.isSafeInteger(minimum) &&
    minimum >= 1
      ? minimum
      : 1;
}
