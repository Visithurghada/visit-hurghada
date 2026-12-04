import type { Language } from './config.ts';

import {
  createRuntimeDestinationContext
} from './runtime-experience-destinations.ts';

import {
  resolveFeaturedExperienceDestination,
  type FeaturedExperienceDestination
} from './featured-experience-destinations.ts';

export function getFeaturedExperienceDestination(
  experienceId: string,
  language: Language
): FeaturedExperienceDestination | null {
  return resolveFeaturedExperienceDestination(
    experienceId,
    language,
    createRuntimeDestinationContext()
  );
}
