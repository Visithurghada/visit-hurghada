export const supportedLanguages = ['en', 'de'] as const;

export type Language = typeof supportedLanguages[number];

export const defaultLanguage: Language = 'en';

export const languageConfig = {
  en: {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    locale: 'en-GB',
    hreflang: 'en',
    direction: 'ltr',
    prefix: '/en/',
  },
  de: {
    code: 'de',
    name: 'German',
    nativeName: 'Deutsch',
    locale: 'de-DE',
    hreflang: 'de',
    direction: 'ltr',
    prefix: '/de/',
  },
} as const;

export const internationalizationConfig = {
  siteUrl: 'https://visit-hurghada.de',
  defaultLanguage,
  supportedLanguages,
  prefixDefaultLanguage: true,
  trailingSlash: true,
  fallbackLanguage: defaultLanguage,
  automaticLanguageRedirect: false,
} as const;

export function isSupportedLanguage(
  value: unknown
): value is Language {
  return typeof value === 'string' &&
    supportedLanguages.some(language => language === value);
}

export function resolveLanguage(value: unknown): Language {
  return isSupportedLanguage(value)
    ? value
    : defaultLanguage;
}

export function getLanguageConfig(language: Language) {
  return languageConfig[resolveLanguage(language)];
}

export function getLanguagePrefix(language: Language): string {
  return getLanguageConfig(language).prefix;
}
