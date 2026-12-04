import {
  getExperienceSlug
} from './experience-routes.ts';

import type { Language } from './config.ts';

import {
  identifySeoExperienceRoute
} from './seo-experience-routes.mjs';

export function getExperiencePreviewSlug(
  experienceId: string,
  language: Language
): string {
  return getExperienceSlug(experienceId, language);
}

export function getExperiencePreviewPath(
  experienceId: string,
  language: Language
): string {
  const slug = getExperiencePreviewSlug(
    experienceId,
    language
  );

  return `/dev/experiences/preview/${language}/${slug}/`;
}

export function resolveExperiencePreviewPath(
  pathname: string
): string {
  const route = identifySeoExperienceRoute(pathname);

  if (!route || route.language === null) {
    throw new Error(
      `Invalid localized experience preview path: ${pathname}`
    );
  }

  return getExperiencePreviewPath(
    route.experienceId,
    route.language
  );
}

export function isExperiencePreviewPath(
  pathname: string
): boolean {
  return /^\/dev\/experiences\/preview(?:\/|$)/
    .test(pathname);
}

export function shouldNoindexExperience(
  published: boolean,
  pathname: string
): boolean {
  return published !== true ||
    isExperiencePreviewPath(pathname);
}
