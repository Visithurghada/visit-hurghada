import {
  isSupportedLanguage,
  type Language
} from './config.ts';

import {
  resolveExperienceDestination,
  type ExperienceDestinationContext,
  type ExperienceDestinationKind
} from './experience-destinations.ts';

export const FOOTER_EXPERIENCE_IDS = Object.freeze([
  '3072',
  '11464',
  '11636',
  '11714',
  '12718'
] as const);

export type FooterExperienceId =
  typeof FOOTER_EXPERIENCE_IDS[number];

export const FOOTER_ENGLISH_LANGUAGE_NOTICE =
  'Detailseite auf Englisch verfügbar';

export const FOOTER_UNAVAILABLE_NOTICES = Object.freeze({
  en: 'Coming soon',
  de: 'In Vorbereitung'
} as const);

const footerExperienceIds: ReadonlySet<string> =
  new Set(FOOTER_EXPERIENCE_IDS);

export interface FooterExperienceDestination {
  kind: ExperienceDestinationKind;
  href: string;
  destinationLanguage: Language;
  languageMatched: boolean;
  showLanguageNotice: boolean;
}

export function isFooterExperienceId(
  value: unknown
): value is FooterExperienceId {
  return (
    typeof value === 'string'
    && footerExperienceIds.has(value)
  );
}

export function getFooterUnavailableNotice(
  language: Language
): string {
  if (!isSupportedLanguage(language)) {
    throw new Error('Unsupported footer language.');
  }

  return FOOTER_UNAVAILABLE_NOTICES[language];
}

export function resolveFooterExperienceDestination(
  experienceId: string,
  language: Language,
  context: ExperienceDestinationContext
): FooterExperienceDestination | null {
  if (!isFooterExperienceId(experienceId)) {
    throw new Error('Invalid footer experience identity.');
  }

  if (!isSupportedLanguage(language)) {
    throw new Error('Unsupported footer language.');
  }

  if (
    !context
    || typeof context !== 'object'
    || typeof context.getPublicRoute !== 'function'
    || typeof context.isLegacyAvailable !== 'function'
  ) {
    throw new Error('Invalid footer destination context.');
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
