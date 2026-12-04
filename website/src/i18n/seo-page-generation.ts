import registry from '../data/seo-url-registry.json' with { type: 'json' };

import type { Language } from './config.ts';

import {
  isSupportedLanguage
} from './config.ts';

import {
  getPlannedExperiencePath,
  identifySeoExperienceRoute,
  isSeoMigrationActive
} from './seo-experience-routes.mjs';

export interface SeoPublicationState {
  migrationActive: boolean;
  publicationApproved: boolean;
  contentPublished: boolean;
}

export interface SeoPageParams {
  lang: Language;
  section: string;
  slug: string;
}

export interface SeoPageCandidate {
  id: string;
  language: Language;
  published: boolean;
}

export function canGenerateSeoPage(
  state: SeoPublicationState
): boolean {
  return (
    state.migrationActive === true &&
    state.publicationApproved === true &&
    state.contentPublished === true
  );
}

export function getSeoPageParams(
  experienceId: string,
  language: Language
): SeoPageParams {
  const pathname = getPlannedExperiencePath(
    experienceId,
    language
  );

  const segments = pathname.split('/').filter(Boolean);

  const [lang, section, slug] = segments;

  const identified = identifySeoExperienceRoute(pathname);

  if (
    segments.length !== 3 ||
    !lang ||
    !isSupportedLanguage(lang) ||
    lang !== language ||
    !section ||
    !slug ||
    !identified ||
    identified.kind !== 'seo-target' ||
    identified.experienceId !== experienceId ||
    identified.language !== language
  ) {
    throw new Error(
      `Invalid SEO page route: ${pathname}`
    );
  }

  return {
    lang,
    section,
    slug
  };
}

export function shouldGenerateSeoExperience(
  experience: SeoPageCandidate
): boolean {
  if (
    !Object.hasOwn(
      registry.experiences,
      experience.id
    )
  ) {
    throw new Error(
      `Missing SEO registry entry: ${experience.id}`
    );
  }

  if (!isSupportedLanguage(experience.language)) {
    throw new Error('Unsupported SEO page language.');
  }

  const id = experience.id as
    keyof typeof registry.experiences;

  return canGenerateSeoPage({
    migrationActive: isSeoMigrationActive(),
    publicationApproved:
      registry.experiences[id].publicationApproved,
    contentPublished: experience.published
  });
}

export function buildSeoStaticPaths<
  T extends SeoPageCandidate
>(
  experiences: readonly T[],
  eligible: (experience: T) => boolean =
    shouldGenerateSeoExperience
): Array<{
  params: SeoPageParams;
  props: { experience: T };
}> {
  const paths = new Set<string>();

  return experiences.flatMap(experience => {
    if (!eligible(experience)) {
      return [];
    }

    if (experience.published !== true) {
      throw new Error(
        `Unpublished SEO candidate: ${experience.id}`
      );
    }

    const params = getSeoPageParams(
      experience.id,
      experience.language
    );

    const pathname =
      `/${params.lang}/${params.section}/${params.slug}/`;

    if (paths.has(pathname)) {
      throw new Error(
        `Duplicate SEO static path: ${pathname}`
      );
    }

    paths.add(pathname);

    return [{
      params,
      props: { experience }
    }];
  });
}
