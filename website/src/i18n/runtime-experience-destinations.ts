import type { Language } from './config.ts';

import {
  createRuntimeLanguageContext
} from './runtime-language-routing.ts';

import {
  resolveExperienceDestination
} from './experience-destinations.ts';

import type {
  ExperienceDestination,
  ExperienceDestinationContext,
  ExperienceFallbackPolicy
} from './experience-destinations.ts';

/**
 * Public destination consumers must never obtain
 * development-preview routes through this adapter.
 */
export function createRuntimeDestinationContext():
  ExperienceDestinationContext {

  const runtime = createRuntimeLanguageContext(false);

  return {
    getPublicRoute: runtime.getPublicRoute,
    isLegacyAvailable: runtime.isLegacyAvailable
  };
}

export function getExperienceDestination(
  experienceId: string,
  language: Language,
  fallbackPolicy: ExperienceFallbackPolicy = 'same-language'
): ExperienceDestination | null {
  return resolveExperienceDestination(
    experienceId,
    language,
    fallbackPolicy,
    createRuntimeDestinationContext()
  );
}

export function getExperienceDestinationPath(
  experienceId: string,
  language: Language,
  fallbackPolicy: ExperienceFallbackPolicy = 'same-language'
): string | null {
  return getExperienceDestination(
    experienceId,
    language,
    fallbackPolicy
  )?.pathname ?? null;
}
