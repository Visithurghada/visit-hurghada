import {
  isExperiencePreviewPath
} from './experience-preview-routes.ts';

import {
  normalizeSeoPath
} from './seo-experience-routes.mjs';

export type ExperienceRenderingContext =
  'public' | 'preview';

export interface ExperienceRenderingContextInput {
  pathname: string;
  development: boolean;
  published: boolean;
}

export function resolveExperienceRenderingContext(
  input: ExperienceRenderingContextInput
): ExperienceRenderingContext {

  const pathname = normalizeSeoPath(input.pathname);

  if (pathname === null) {
    throw new Error(
      'Invalid experience rendering pathname.'
    );
  }

  if (isExperiencePreviewPath(pathname)) {

    if (input.development !== true) {
      throw new Error(
        'Experience preview rendering requires development mode.'
      );
    }

    return 'preview';
  }

  if (input.published !== true) {
    throw new Error(
      'Unpublished experience requires preview rendering context.'
    );
  }

  return 'public';
}

export function allowsPreviewRecommendations(
  context: ExperienceRenderingContext,
  development: boolean,
  allowDevelopmentPreviews: boolean
): boolean {

  return (
    context === 'preview' &&
    development === true &&
    allowDevelopmentPreviews === true
  );
}
