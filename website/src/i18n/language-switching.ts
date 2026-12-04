import {
  isSupportedLanguage,
  supportedLanguages,
} from './config.ts';

import type { Language } from './config.ts';

import {
  normalizePathname,
  identifyPage,
  getPageUrl,
} from './routes.ts';

import {
  identifyExperienceRoute,
  identifyLegacyExperience,
  getExperienceUrl,
} from './experience-routes.ts';

export type LanguageSwitchKind =
  | 'page'
  | 'experience'
  | 'legacy-experience'
  | 'fallback';

export interface LanguageSwitchResult {
  language: Language;
  pathname: string;
  kind: LanguageSwitchKind;
  equivalent: boolean;
}

export function resolveLanguageSwitch(
  pathname: string,
  language: Language
): LanguageSwitchResult {
  if (!isSupportedLanguage(language)) {
    throw new Error('Unsupported language.');
  }

  const normalized = normalizePathname(pathname);

  const page = identifyPage(normalized);

  if (page) {
    return {
      language,
      pathname: getPageUrl(page, language),
      kind: 'page',
      equivalent: true,
    };
  }

  const experience = identifyExperienceRoute(normalized);

  if (experience) {
    return {
      language,
      pathname: getExperienceUrl(
        experience.tourId,
        language
      ),
      kind: 'experience',
      equivalent: true,
    };
  }

  const legacyId = identifyLegacyExperience(normalized);

  if (legacyId) {
    return {
      language,
      pathname: getExperienceUrl(
        legacyId,
        language
      ),
      kind: 'legacy-experience',
      equivalent: true,
    };
  }

  return {
    language,
    pathname: getPageUrl('home', language),
    kind: 'fallback',
    equivalent: false,
  };
}

export function getLanguageAlternatives(
  pathname: string
): LanguageSwitchResult[] {
  return supportedLanguages.map(language =>
    resolveLanguageSwitch(pathname, language)
  );
}

export function getLanguageSwitchUrl(
  pathname: string,
  language: Language
): string {
  return resolveLanguageSwitch(
    pathname,
    language
  ).pathname;
}
