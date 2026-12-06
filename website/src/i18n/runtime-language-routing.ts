import type { Language } from './config.ts';

import {
  supportedLanguages
} from './config.ts';

import {
  getPageUrl
} from './routes.ts';

import {
  identifyCategoryRoute,
  getPublicCategoryPath
} from './category-routes.mjs';

import {
  getLocalizedExperience
} from './experience-registry.ts';

import {
  getPublicExperienceRoute
} from './public-experience-routes.ts';

import {
  identifySeoExperienceRoute,
  normalizeSeoPath
} from './seo-experience-routes.mjs';

import {
  resolvePublicLanguageSwitch
} from './public-language-switching.ts';

import type {
  LanguageRoutingContext,
  PublicLanguageSwitchResult
} from './public-language-switching.ts';

import { findEditorialRoute, getEditorialRoute } from './editorial-routes.ts';
import tours from '../data/tours.json';

// Only implemented general pages belong here.
// Registered future routes are not automatically public.
const implementedGeneralPaths = new Set<string>([
  '/',
  ...supportedLanguages.flatMap(language => [
    getPageUrl('home', language),
    getPageUrl('checkout', language)
  ])
]);

// Existing WordPress routes are generated from tours.json.
// Keep this availability source aligned with the legacy
// Astro page generator until legacy migration is activated.
const legacyPaths = new Set<string>();

for (const tour of tours) {
  const segments = tour.originalUrl
    .split('/')
    .filter(Boolean);

  const slug = segments.at(-1);

  if (!slug) {
    throw new Error('Invalid legacy tour URL.');
  }

  const pathname = normalizeSeoPath(`/trip/${slug}/`);

  if (pathname === null) {
    throw new Error('Invalid legacy tour pathname.');
  }

  if (legacyPaths.has(pathname)) {
    throw new Error(
      `Duplicate legacy tour pathname: ${pathname}`
    );
  }

  legacyPaths.add(pathname);
}

export function isImplementedGeneralPath(
  pathname: string
): boolean {
  const normalized = normalizeSeoPath(pathname);

  if (normalized === null) {
    return false;
  }

  if (implementedGeneralPaths.has(normalized)) {
    return true;
  }

  const category = identifyCategoryRoute(normalized);

  if (!category) {
    return false;
  }

  return getPublicCategoryPath(
    category.id,
    category.language
  ) === normalized;
}

export function isAvailableLegacyPath(
  pathname: string
): boolean {
  const normalized = normalizeSeoPath(pathname);

  if (normalized === null) {
    return false;
  }

  const identified =
    identifySeoExperienceRoute(normalized);

  return identified?.kind === 'wordpress-legacy' &&
    legacyPaths.has(normalized);
}

export function createRuntimeLanguageContext(
  development = false
): LanguageRoutingContext {
  const allowPreview = development === true;

  return {
    development: allowPreview,

    isPageAvailable:
      isImplementedGeneralPath,

    isLegacyAvailable:
      isAvailableLegacyPath,

    isPreviewAvailable(
      experienceId,
      language
    ) {
      if (!allowPreview) {
        return false;
      }

      return getLocalizedExperience(
        experienceId,
        language,
        { preview: true }
      ) !== null;
    },

    getPublicRoute(
      experienceId,
      language
    ) {
      const experience = getLocalizedExperience(
        experienceId,
        language
      );

      return experience
        ? getPublicExperienceRoute(experience)
        : null;
    }
  };
}

export function resolveRuntimeLanguageSwitch(
  pathname: string,
  language: Language,
  development = false
): PublicLanguageSwitchResult {
  const editorial = typeof pathname === "string" ? findEditorialRoute(pathname, development === true) : null;
  if (editorial) {
    const preview = development === true && pathname.startsWith('/dev/content/');
    const localized = getEditorialRoute(editorial.id, language, preview);
    return localized
      ? { language, pathname: preview ? localized.previewPath : localized.pathname, kind: preview ? 'preview' : 'page', equivalent: true }
      : { language, pathname: getPageUrl('home', language), kind: 'fallback', equivalent: false };
  }

  return resolvePublicLanguageSwitch(
    pathname,
    language,
    createRuntimeLanguageContext(development)
  );
}

export function getRuntimeLanguageAlternatives(
  pathname: string,
  development = false
): PublicLanguageSwitchResult[] {
  return supportedLanguages.map(language => resolveRuntimeLanguageSwitch(pathname, language, development));
}
