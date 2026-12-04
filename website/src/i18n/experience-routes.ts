import { isNativeExperienceId } from '../lib/experience-id.ts';

import routes from '../data/experience-routes.json' with { type: 'json' };

import tours from '../data/tours.json' with { type: 'json' };

import {
  isSupportedLanguage,
  supportedLanguages,
  internationalizationConfig,
} from './config.ts';

import type { Language } from './config.ts';

import { normalizePathname } from './routes.ts';

export type ExperienceId = keyof typeof routes;

export interface ExperienceRoute {
  tourId: ExperienceId;
  language: Language;
  slug: string;
  pathname: string;
}

export function isExperienceId(
  value: unknown
): value is ExperienceId {
  return typeof value === 'string' &&
    Object.hasOwn(routes, value);
}

export function getExperienceIds(): ExperienceId[] {
  return Object.keys(routes) as ExperienceId[];
}

export function getExperienceSlug(
  tourId: string,
  language: Language
): string {
  if (!isExperienceId(tourId)) {
    throw new Error('Unknown experience identifier.');
  }

  if (!isSupportedLanguage(language)) {
    throw new Error('Unsupported language.');
  }

  return routes[tourId][language];
}

export function getExperienceUrl(
  tourId: string,
  language: Language
): string {
  const slug = getExperienceSlug(tourId, language);

  return `/${language}/trip/${slug}/`;
}

export function getAbsoluteExperienceUrl(
  tourId: string,
  language: Language
): string {
  return new URL(
    getExperienceUrl(tourId, language),
    internationalizationConfig.siteUrl
  ).href;
}

export function getExperienceRoutes(): ExperienceRoute[] {
  return getExperienceIds().flatMap(tourId =>
    supportedLanguages.map(language => ({
      tourId,
      language,
      slug: getExperienceSlug(tourId, language),
      pathname: getExperienceUrl(tourId, language),
    }))
  );
}

export function identifyExperienceRoute(
  pathname: string
): ExperienceRoute | null {
  const normalized = normalizePathname(pathname);

  return getExperienceRoutes().find(
    route => route.pathname === normalized
  ) ?? null;
}

export function getLegacyExperiencePath(
  tourId: string
): string | null {
  if (!isExperienceId(tourId)) {
    throw new Error('Unknown experience identifier.');
  }

  if (isNativeExperienceId(tourId)) {
    return null;
  }

  const tour = tours.find(
    item => String(item.id) === tourId
  );

  if (!tour) {
    throw new Error('Original experience not found.');
  }

  const url = new URL(tour.originalUrl);

  if (
    url.origin !== internationalizationConfig.siteUrl
  ) {
    throw new Error('Unexpected legacy URL origin.');
  }

  return normalizePathname(url.pathname);
}

export function identifyLegacyExperience(
  pathname: string
): ExperienceId | null {
  const normalized = normalizePathname(pathname);

  return getExperienceIds().find(tourId => {
    const legacyPath = getLegacyExperiencePath(tourId);

    return legacyPath !== null
      && legacyPath === normalized;
  }) ?? null;
}

export function getEquivalentExperienceUrl(
  pathname: string,
  language: Language
): string | null {
  if (!isSupportedLanguage(language)) {
    throw new Error('Unsupported language.');
  }

  const localized = identifyExperienceRoute(pathname);

  if (localized) {
    return getExperienceUrl(
      localized.tourId,
      language
    );
  }

  const legacyId = identifyLegacyExperience(pathname);

  return legacyId
    ? getExperienceUrl(legacyId, language)
    : null;
}

export function getLegacyExperienceRedirects() {
  return getExperienceIds().flatMap(tourId => {
    const source = getLegacyExperiencePath(tourId);

    if (source === null) {
      return [];
    }

    return [{
      tourId,
      source,
      destination: getExperienceUrl(
        tourId,
        internationalizationConfig.defaultLanguage
      ),
      status: 301 as const,
    }];
  });
}

// Centralized SEO migration API.
//
// These functions describe planned routes only.
// They do not authorize publication or redirects.
// Existing routing contracts remain unchanged
// until category-specific route generation is ready.

export {
  normalizeSeoPath,
  getSeoExperienceIds,
  getPlannedExperiencePath,
  getPlannedExperienceUrl,
  getPreviousExperiencePath,
  getSeoExperienceSection,
  identifySeoExperienceRoute,
  getPlannedExperienceAlternatives,
  getSeoMigrationInventory,
  isSeoMigrationActive,
} from './seo-experience-routes.mjs';

export type {
  SeoExperienceSection,
  SeoRouteKind,
  SeoExperienceRoute,
  SeoLanguageAlternative,
} from './seo-experience-routes.mjs';
