export type ExperienceOrigin = 'wordpress' | 'native';

export function isLegacyExperienceId(
  value: unknown
): value is string {
  return typeof value === 'string'
    && /^[1-9]\d*$/.test(value);
}

export function isNativeExperienceId(
  value: unknown
): value is string {
  return typeof value === 'string'
    && /^vh-(?!000000)\d{6}$/.test(value);
}

export function isValidExperienceId(
  value: unknown
): value is string {
  return isLegacyExperienceId(value)
    || isNativeExperienceId(value);
}

export function getExperienceOrigin(
  value: unknown
): ExperienceOrigin | null {
  if (isLegacyExperienceId(value)) {
    return 'wordpress';
  }

  if (isNativeExperienceId(value)) {
    return 'native';
  }

  return null;
}
