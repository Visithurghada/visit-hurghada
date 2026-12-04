import { ui } from './ui.ts';

import {
  defaultLanguage,
  resolveLanguage,
} from './config.ts';

import type { Language } from './config.ts';

export type { Language } from './config.ts';

export type TranslationKey =
  keyof typeof ui[typeof defaultLanguage];

export function getLangFromUrl(url: URL): Language {
  const [, language] = url.pathname.split('/');

  return resolveLanguage(language);
}

export function useTranslations(language: Language) {
  const lang = resolveLanguage(language);

  return function t(key: TranslationKey): string {
    return ui[lang][key] ?? ui[defaultLanguage][key];
  };
}
