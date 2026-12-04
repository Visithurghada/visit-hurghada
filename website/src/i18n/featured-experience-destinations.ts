import {
  isSupportedLanguage,
  type Language
} from './config.ts';

import {
  resolveExperienceDestination,
  type ExperienceDestinationContext,
  type ExperienceDestinationKind
} from './experience-destinations.ts';

export const FEATURED_EXPERIENCE_IDS = Object.freeze([
  '11714',
  '11728',
  '11821',
  '3072',
  '11636',
  '11911',
  '11683',
  '11882',
  '11464',
  '12718',
  '11535',
  '11809'
] as const);

export type FeaturedExperienceId =
  typeof FEATURED_EXPERIENCE_IDS[number];

export const FEATURED_PARTNER_ID = '11911';

export const FEATURED_PARTNER_URL =
  'https://seapiratesegypt.com/';

export const FEATURED_ENGLISH_LANGUAGE_NOTICE =
  'Detailseite auf Englisch verfügbar';

export interface FeaturedExperienceDestination {
  kind: ExperienceDestinationKind | 'editorial-partner';
  href: string;
  destinationLanguage: Language | null;
  languageMatched: boolean | null;
  showLanguageNotice: boolean;
}

const featuredIds = new Set<string>(
  FEATURED_EXPERIENCE_IDS
);

export function isFeaturedExperienceId(
  value: unknown
): value is FeaturedExperienceId {
  return (
    typeof value === 'string'
    && featuredIds.has(value)
  );
}

export function resolveFeaturedExperienceDestination(
  experienceId: string,
  language: Language,
  context: ExperienceDestinationContext
): FeaturedExperienceDestination | null {
  if (!isFeaturedExperienceId(experienceId)) {
    throw new Error('Invalid featured experience ID.');
  }

  if (!isSupportedLanguage(language)) {
    throw new Error('Unsupported featured experience language.');
  }

  if (
    !context
    || typeof context !== 'object'
    || typeof context.getPublicRoute !== 'function'
    || typeof context.isLegacyAvailable !== 'function'
  ) {
    throw new Error('Invalid featured destination context.');
  }

  if (experienceId === FEATURED_PARTNER_ID) {
    return {
      kind: 'editorial-partner',
      href: FEATURED_PARTNER_URL,
      destinationLanguage: null,
      languageMatched: null,
      showLanguageNotice: false
    };
  }

  const destination = resolveExperienceDestination(
    experienceId,
    language,
    'allow-english',
    context
  );

  if (destination === null) {
    return null;
  }

  return {
    kind: destination.kind,
    href: destination.pathname,
    destinationLanguage: destination.destinationLanguage,
    languageMatched: destination.languageMatched,
    showLanguageNotice: !destination.languageMatched
  };
}
