import type { Language } from './config.ts';

import {
  resolveFooterExperienceDestination,
  type FooterExperienceDestination
} from './footer-experience-destinations.ts';

import {
  createRuntimeDestinationContext
} from './runtime-experience-destinations.ts';

export function getFooterExperienceDestination(
  experienceId: string,
  language: Language
): FooterExperienceDestination | null {
  return resolveFooterExperienceDestination(
    experienceId,
    language,
    createRuntimeDestinationContext()
  );
}
