import registry from '../data/seo-url-registry.json'
  with { type: 'json' };

const languages = new Set(
  registry.supportedLanguages
);

const experiences = registry.experiences;

const routeIndex = new Map();

function requireLanguage(language) {
  if (!languages.has(language)) {
    throw new RangeError(
      `Unsupported SEO language: ${language}`
    );
  }
}

function requireExperience(experienceId) {
  const id = String(experienceId);

  if (!Object.hasOwn(experiences, id)) {
    throw new RangeError(
      `Unknown SEO experience: ${id}`
    );
  }

  return experiences[id];
}

export function normalizeSeoPath(pathname) {
  if (
    typeof pathname !== 'string' ||
    !pathname.startsWith('/') ||
    pathname.startsWith('//') ||
    /[\s\\?#%]/.test(pathname) ||
    pathname.includes('//')
  ) {
    return null;
  }

  const segments = pathname.split('/');

  if (
    segments.includes('.') ||
    segments.includes('..')
  ) {
    return null;
  }

  return pathname.endsWith('/')
    ? pathname
    : `${pathname}/`;
}

function registerRoute(
  pathname,
  experienceId,
  language,
  kind
) {
  const normalized = normalizeSeoPath(pathname);

  if (!normalized || normalized !== pathname) {
    throw new Error(
      `Invalid registered SEO path: ${pathname}`
    );
  }

  if (routeIndex.has(normalized)) {
    throw new Error(
      `Duplicate registered SEO path: ${normalized}`
    );
  }

  routeIndex.set(
    normalized,
    Object.freeze({
      experienceId,
      language,
      kind,
      pathname: normalized
    })
  );
}

for (const [id, entry] of Object.entries(experiences)) {

  if (entry.experienceId !== id) {
    throw new Error(
      `SEO experience identity mismatch: ${id}`
    );
  }

  for (const language of languages) {

    const localized = entry.localized[language];

    if (!localized) {
      throw new Error(
        `Missing SEO localization: ${id}/${language}`
      );
    }

    registerRoute(
      localized.pathname,
      id,
      language,
      'seo-target'
    );

    registerRoute(
      localized.previousPath,
      id,
      language,
      'previous-localized'
    );
  }

  if (entry.legacyPath) {
    registerRoute(
      entry.legacyPath,
      id,
      null,
      'wordpress-legacy'
    );
  }
}

export function getSeoExperienceIds() {
  return Object.keys(experiences);
}

export function getPlannedExperiencePath(
  experienceId,
  language
) {
  requireLanguage(language);

  return requireExperience(experienceId)
    .localized[language].pathname;
}

export function getPlannedExperienceUrl(
  experienceId,
  language
) {
  return new URL(
    getPlannedExperiencePath(
      experienceId,
      language
    ),
    registry.siteUrl
  ).href;
}

export function getPreviousExperiencePath(
  experienceId,
  language
) {
  requireLanguage(language);

  return requireExperience(experienceId)
    .localized[language].previousPath;
}

export function getLegacyExperiencePath(
  experienceId
) {
  return requireExperience(experienceId)
    .legacyPath;
}

export function getSeoExperienceSection(
  experienceId
) {
  return requireExperience(experienceId)
    .section;
}

export function identifySeoExperienceRoute(
  pathname
) {
  const normalized = normalizeSeoPath(pathname);

  if (!normalized) {
    return null;
  }

  return routeIndex.get(normalized) ?? null;
}

export function getPlannedExperienceAlternatives(
  experienceId
) {
  requireExperience(experienceId);

  return [...languages].map(language => ({
    language,
    pathname: getPlannedExperiencePath(
      experienceId,
      language
    ),
    absoluteUrl: getPlannedExperienceUrl(
      experienceId,
      language
    )
  }));
}

export function getSeoMigrationInventory() {
  return [...routeIndex.values()].map(
    route => ({ ...route })
  );
}

export function isSeoMigrationActive() {
  return registry.migrationActive === true;
}

// Planned migration data only.
//
// This module does not authorize publication,
// generate public routes, produce hreflang tags,
// or activate HTTP redirects.
//
// Publication eligibility must be obtained
// from the existing experience registry.
