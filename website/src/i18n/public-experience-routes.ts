import type { Language } from './config.ts';

import {
  isSupportedLanguage,
  internationalizationConfig
} from './config.ts';

import {
  isExperienceId,
  getExperienceUrl
} from './experience-routes.ts';

import {
  getPlannedExperiencePath
} from './seo-experience-routes.mjs';

import {
  canGenerateSeoPage,
  shouldGenerateSeoExperience
} from './seo-page-generation.ts';

import type {
  SeoPublicationState,
  SeoPageCandidate
} from './seo-page-generation.ts';

export type PublicExperienceRouteKind =
  | 'previous-localized'
  | 'seo-target';

export interface PublicExperienceRoute {
  experienceId: string;
  language: Language;
  pathname: string;
  absoluteUrl: string;
  kind: PublicExperienceRouteKind;
}

function validateIdentity(
  experienceId: string,
  language: Language
): void {
  if (!isExperienceId(experienceId)) {
    throw new Error('Unknown experience identifier.');
  }

  if (!isSupportedLanguage(language)) {
    throw new Error('Unsupported language.');
  }
}

function createPublicRoute(
  experienceId: string,
  language: Language,
  useSeoRoute: boolean
): PublicExperienceRoute {
  const pathname = useSeoRoute
    ? getPlannedExperiencePath(experienceId, language)
    : getExperienceUrl(experienceId, language);

  return {
    experienceId,
    language,
    pathname,
    absoluteUrl: new URL(
      pathname,
      internationalizationConfig.siteUrl
    ).href,
    kind: useSeoRoute
      ? 'seo-target'
      : 'previous-localized'
  };
}

// Pure policy resolver for explicit publication states.
// Intended for policy validation and isolated fixtures.
// It does not independently authorize publication.
export function resolvePublicExperienceRoute(
  experienceId: string,
  language: Language,
  state: SeoPublicationState
): PublicExperienceRoute | null {
  validateIdentity(experienceId, language);

  if (state.contentPublished !== true) {
    return null;
  }

  return createPublicRoute(
    experienceId,
    language,
    canGenerateSeoPage(state)
  );
}

// Runtime adapter for candidates obtained from the
// validated experience publication registry.
// Uses the same migration gate as Astro page generation.
export function getPublicExperienceRoute(
  experience: SeoPageCandidate
): PublicExperienceRoute | null {
  validateIdentity(
    experience.id,
    experience.language
  );

  if (experience.published !== true) {
    return null;
  }

  return createPublicRoute(
    experience.id,
    experience.language,
    shouldGenerateSeoExperience(experience)
  );
}

export function getPublicExperiencePath(
  experience: SeoPageCandidate
): string | null {
  return getPublicExperienceRoute(experience)
    ?.pathname ?? null;
}

export function getPublicExperienceAbsoluteUrl(
  experience: SeoPageCandidate
): string | null {
  return getPublicExperienceRoute(experience)
    ?.absoluteUrl ?? null;
}
