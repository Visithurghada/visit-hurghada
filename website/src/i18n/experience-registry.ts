import { gitCatalogRelease } from "../lib/catalog-release.ts";
import metadataFile from '../data/experiences/metadata.json';

import {
  isSupportedLanguage,
  supportedLanguages,
  type Language
} from './config.ts';

import {
  isExperienceId,
  getExperienceIds,
  getExperienceUrl
} from './experience-routes.ts';

import {
  getPublicExperiencePath
} from './public-experience-routes.ts';

import {
  validateExperienceContent
} from './experience-content-validation.ts';

import type {
  ExperienceContent
} from './experience-content.ts';

export interface ExperienceMetadata {
  id: string;
  origin: "wordpress" | "native";
  durationScope?: "total-experience" | "on-water";
  category: string;
  destination: string;
  durationMinutes: number | null;
  activityDurationMinutes?: number;
  durationType?: "flexible";
  durationStatus: string;
  durationOptionsNights: number[];
  image: string | null;
  gallery: string[];
  imageStatus: string;
  inquiryOnly: boolean;
  contentStatus: string;
  publicationApproved: boolean;
  supportedLanguages: string[];
  pickupTime?: string;
  estimatedReturn?: {
    from: string;
    to: string;
  };
  partner?: string;
  partnerWebsite?: string;
  entranceTicketIncluded?: boolean;
}

const metadata = metadataFile.experiences as unknown as
  Record<string, ExperienceMetadata>;

const contentModules = import.meta.glob<unknown>(
  '../data/experiences/{en,de}/*.json',
  {
    eager: true,
    import: 'default'
  }
);

export function getExperienceMetadata(
  experienceId: string
): ExperienceMetadata | null {

  if (!isExperienceId(experienceId)) return null;

  if (!Object.hasOwn(metadata, experienceId)) {
    return null;
  }

  return structuredClone(metadata[experienceId]);
}

export function getExperienceContent(
  experienceId: string,
  language: Language
): ExperienceContent | null {

  if (!isExperienceId(experienceId)) return null;
  if (!isSupportedLanguage(language)) return null;

  const path =
    `../data/experiences/${language}/${experienceId}.json`;

  const product = Object.hasOwn(gitCatalogRelease.products, experienceId) ? gitCatalogRelease.products[experienceId] : undefined;
  const content = product?.[language] ?? contentModules[path];

  const result = validateExperienceContent(
    content,
    experienceId,
    language
  );

  if (!result.valid) return null;

  return structuredClone(content) as ExperienceContent;
}

export function getExperiencePublicationStatus(
  experienceId: string
) {

  const shared = getExperienceMetadata(experienceId);

  if (!shared) {
    return {
      experienceId,
      publishable: false,
      reason: 'unknown_experience',
      languages: []
    };
  }

  const languages = supportedLanguages.map(language => {

    const content = getExperienceContent(
      experienceId,
      language
    );

    const validation = validateExperienceContent(
      content,
      experienceId,
      language,
      shared.publicationApproved
    );

    return {
      language,
      ...validation
    };
  });

  const publishable =
    shared.publicationApproved === true
    && shared.contentStatus === 'published'
    && supportedLanguages.every(language =>
      shared.supportedLanguages.includes(language)
    )
    && languages.every(item => item.publishable);

  return {
    experienceId,
    publishable,
    reason: publishable
      ? 'approved'
      : 'publication_requirements_not_met',
    languages
  };
}

export function isExperiencePublished(
  experienceId: string
): boolean {

  return getExperiencePublicationStatus(
    experienceId
  ).publishable;
}

export function getLocalizedExperience(
  experienceId: string,
  language: Language,
  options: { preview?: boolean } = {}
) {

  if (!isSupportedLanguage(language)) return null;

  const shared = getExperienceMetadata(experienceId);

  const content = getExperienceContent(
    experienceId,
    language
  );

  if (!shared || !content) return null;

  const published = isExperiencePublished(experienceId);

  if (!published && options.preview !== true) {
    return null;
  }

  return {
    id: experienceId,
    language,
    pathname: getExperienceUrl(
      experienceId,
      language
    ),
    publicPathname: getPublicExperiencePath({
      id: experienceId,
      language,
      published
    }),
    metadata: shared,
    content,
    published,
    preview: !published
  };
}

export function getPublishedExperiences(
  language: Language
) {

  if (!isSupportedLanguage(language)) return [];

  return getExperienceIds()
    .map(id => getLocalizedExperience(id, language))
    .filter(item => item !== null);
}

export function getExperiencePreviewInventory() {

  return getExperienceIds().flatMap(id =>
    supportedLanguages
      .map(language =>
        getLocalizedExperience(
          id,
          language,
          { preview: true }
        )
      )
      .filter(item => item !== null)
  );
}

function requirePublishedPathname(item: {
  id: string;
  language: Language;
  publicPathname: string | null;
}): string {
  if (
    typeof item.publicPathname !== 'string' ||
    item.publicPathname.length === 0
  ) {
    throw new Error(
      `Published experience has no public pathname: ${item.id}:${item.language}`
    );
  }

  return item.publicPathname;
}

export function getPublishedExperienceRoutes() {

  return supportedLanguages.flatMap(language =>
    getPublishedExperiences(language).map(item => ({
      experienceId: item.id,
      language: item.language,
      pathname: requirePublishedPathname(item)
    }))
  );
}
