import {
  isSupportedLanguage,
  supportedLanguages
} from './config.ts';

import type { Language } from './config.ts';

import {
  getPageUrl,
  identifyPage
} from './routes.ts';

import {
  getExperiencePreviewPath
} from './experience-preview-routes.ts';

import {
  getSeoExperienceIds,
  identifySeoExperienceRoute,
  normalizeSeoPath
} from './seo-experience-routes.mjs';

import {
  getLegacyExperiencePath
} from './experience-routes.ts';

import type {
  PublicExperienceRoute
} from './public-experience-routes.ts';

export type PublicLanguageSwitchKind =
  | 'page'
  | 'experience'
  | 'legacy-experience'
  | 'preview'
  | 'fallback';

export interface PublicLanguageSwitchResult {
  language: Language;
  pathname: string;
  kind: PublicLanguageSwitchKind;
  equivalent: boolean;
}

export interface LanguageRoutingContext {
  development: boolean;

  isPageAvailable(pathname: string): boolean;

  isLegacyAvailable(pathname: string): boolean;

  isPreviewAvailable(
    experienceId: string,
    language: Language
  ): boolean;

  getPublicRoute(
    experienceId: string,
    language: Language
  ): PublicExperienceRoute | null;
}

function result(
  language: Language,
  pathname: string,
  kind: PublicLanguageSwitchKind,
  equivalent: boolean
): PublicLanguageSwitchResult {
  return {
    language,
    pathname,
    kind,
    equivalent
  };
}

function fallback(
  language: Language
): PublicLanguageSwitchResult {
  const pathname = getPageUrl('home', language);

  return result(
    language,
    pathname,
    'fallback',
    false
  );
}

const previewIndex = new Map<
  string,
  { experienceId: string; language: Language }
>();

for (const experienceId of getSeoExperienceIds()) {
  for (const language of supportedLanguages) {
    const pathname = getExperiencePreviewPath(
      experienceId,
      language
    );

    if (previewIndex.has(pathname)) {
      throw new Error(
        `Duplicate preview route: ${pathname}`
      );
    }

    previewIndex.set(pathname, {
      experienceId,
      language
    });
  }
}

export function resolvePublicLanguageSwitch(
  pathname: string,
  language: Language,
  context: LanguageRoutingContext
): PublicLanguageSwitchResult {
  if (!isSupportedLanguage(language)) {
    throw new Error('Unsupported language.');
  }

  const normalized = normalizeSeoPath(pathname);

  // Explicit type narrowing.
  // Invalid paths must not become homepage fallbacks.
  if (normalized === null) {
    throw new Error('Invalid pathname.');
  }

  const preview = previewIndex.get(normalized);

  if (preview) {
    if (
      context.development === true &&
      context.isPreviewAvailable(
        preview.experienceId,
        preview.language
      ) &&
      context.isPreviewAvailable(
        preview.experienceId,
        language
      )
    ) {
      return result(
        language,
        getExperiencePreviewPath(
          preview.experienceId,
          language
        ),
        'preview',
        true
      );
    }

    return fallback(language);
  }

  const page = identifyPage(normalized);

  if (page) {
    const destination = getPageUrl(
      page,
      language
    );

    if (context.isPageAvailable(destination)) {
      return result(
        language,
        destination,
        'page',
        true
      );
    }

    return fallback(language);
  }

  const experience =
    identifySeoExperienceRoute(normalized);

  if (!experience) {
    return fallback(language);
  }

  const destination = context.getPublicRoute(
    experience.experienceId,
    language
  );

  if (destination) {
    const identifiedDestination =
      identifySeoExperienceRoute(
        destination.pathname
      );

    if (
      destination.experienceId !==
        experience.experienceId ||
      destination.language !== language ||
      !identifiedDestination ||
      identifiedDestination.experienceId !==
        experience.experienceId ||
      identifiedDestination.language !== language ||
      identifiedDestination.kind !== destination.kind ||
      identifiedDestination.pathname !==
        destination.pathname
    ) {
      throw new Error(
        'Invalid public language destination.'
      );
    }

    return result(
      language,
      destination.pathname,
      'experience',
      true
    );
  }

  if (language === 'en') {
    const legacy = getLegacyExperiencePath(
      experience.experienceId
    );

    if (
      legacy &&
      context.isLegacyAvailable(legacy)
    ) {
      return result(
        language,
        legacy,
        'legacy-experience',
        true
      );
    }
  }

  return fallback(language);
}

export function getPublicLanguageAlternatives(
  pathname: string,
  context: LanguageRoutingContext
): PublicLanguageSwitchResult[] {
  return supportedLanguages.map(language =>
    resolvePublicLanguageSwitch(
      pathname,
      language,
      context
    )
  );
}
