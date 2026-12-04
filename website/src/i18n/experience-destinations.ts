import {
  internationalizationConfig,
  isSupportedLanguage
} from './config.ts';

import type { Language } from './config.ts';

import {
  isExperienceId,
  getLegacyExperiencePath
} from './experience-routes.ts';

import {
  identifySeoExperienceRoute
} from './seo-experience-routes.mjs';

import type {
  PublicExperienceRoute
} from './public-experience-routes.ts';

export type ExperienceFallbackPolicy =
  | 'disabled'
  | 'same-language'
  | 'allow-english';

export type ExperienceDestinationKind =
  | 'previous-localized'
  | 'seo-target'
  | 'wordpress-legacy';

export interface ExperienceDestination {
  experienceId: string;
  requestedLanguage: Language;
  destinationLanguage: Language;
  pathname: string;
  absoluteUrl: string;
  kind: ExperienceDestinationKind;
  languageMatched: boolean;
}

export interface ExperienceDestinationContext {
  getPublicRoute(
    experienceId: string,
    language: Language
  ): PublicExperienceRoute | null;

  isLegacyAvailable(pathname: string): boolean;
}

function validateRequest(
  experienceId: string,
  language: Language,
  fallbackPolicy: ExperienceFallbackPolicy
): void {
  if (!isExperienceId(experienceId)) {
    throw new Error('Unknown experience identifier.');
  }

  if (!isSupportedLanguage(language)) {
    throw new Error('Unsupported language.');
  }

  if (
    fallbackPolicy !== 'disabled' &&
    fallbackPolicy !== 'same-language' &&
    fallbackPolicy !== 'allow-english'
  ) {
    throw new Error('Invalid experience fallback policy.');
  }
}

function absoluteUrl(pathname: string): string {
  return new URL(
    pathname,
    internationalizationConfig.siteUrl
  ).href;
}

function createDestination(
  experienceId: string,
  requestedLanguage: Language,
  destinationLanguage: Language,
  pathname: string,
  kind: ExperienceDestinationKind
): ExperienceDestination {
  return {
    experienceId,
    requestedLanguage,
    destinationLanguage,
    pathname,
    absoluteUrl: absoluteUrl(pathname),
    kind,
    languageMatched:
      requestedLanguage === destinationLanguage
  };
}

function validatePublicDestination(
  experienceId: string,
  language: Language,
  destination: PublicExperienceRoute
): void {
  if (
    typeof destination !== 'object' ||
    destination === null ||
    (
      destination.kind !== 'previous-localized' &&
      destination.kind !== 'seo-target'
    )
  ) {
    throw new Error('Invalid public experience destination.');
  }

  const identified = identifySeoExperienceRoute(
    destination.pathname
  );

  if (
    destination.experienceId !== experienceId ||
    destination.language !== language ||
    !identified ||
    identified.experienceId !== experienceId ||
    identified.language !== language ||
    identified.kind !== destination.kind ||
    identified.pathname !== destination.pathname ||
    destination.absoluteUrl !==
      absoluteUrl(destination.pathname)
  ) {
    throw new Error('Invalid public experience destination.');
  }
}

/**
 * Select a destination without independently authorizing
 * publication or activating redirects.
 *
 * The supplied context must originate from the validated
 * publication and legacy availability infrastructure.
 *
 * Invalid public destinations fail closed instead of
 * silently falling back to another URL.
 */
export function resolveExperienceDestination(
  experienceId: string,
  language: Language,
  fallbackPolicy: ExperienceFallbackPolicy,
  context: ExperienceDestinationContext
): ExperienceDestination | null {
  validateRequest(
    experienceId,
    language,
    fallbackPolicy
  );

  if (
    typeof context !== 'object' ||
    context === null ||
    typeof context.getPublicRoute !== 'function' ||
    typeof context.isLegacyAvailable !== 'function'
  ) {
    throw new Error('Invalid experience destination context.');
  }

  const publicRoute = context.getPublicRoute(
    experienceId,
    language
  );

  if (publicRoute !== null) {
    validatePublicDestination(
      experienceId,
      language,
      publicRoute
    );

    return createDestination(
      experienceId,
      language,
      language,
      publicRoute.pathname,
      publicRoute.kind
    );
  }

  if (fallbackPolicy === 'disabled') {
    return null;
  }

  if (
    fallbackPolicy === 'same-language' &&
    language !== 'en'
  ) {
    return null;
  }

  const legacyPath = getLegacyExperiencePath(
    experienceId
  );

  if (!legacyPath) {
    return null;
  }

  const identified = identifySeoExperienceRoute(
    legacyPath
  );

  if (
    !identified ||
    identified.experienceId !== experienceId ||
    identified.kind !== 'wordpress-legacy' ||
    identified.language !== null ||
    identified.pathname !== legacyPath
  ) {
    throw new Error('Invalid legacy experience destination.');
  }

  if (context.isLegacyAvailable(legacyPath) !== true) {
    return null;
  }

  return createDestination(
    experienceId,
    language,
    'en',
    legacyPath,
    'wordpress-legacy'
  );
}
