import registry from '../data/category-registry.json' with { type: 'json' };

const categories = registry.categories;
const languages = new Set(registry.supportedLanguages);
const identities = Object.keys(categories);
const routeIndex = new Map();

export function isCategoryId(value) {
  return typeof value === 'string'
    && Object.hasOwn(categories, value);
}

function requireCategory(id, language) {
  if (!isCategoryId(id)) {
    throw new Error('Invalid category identity.');
  }

  if (!languages.has(language)) {
    throw new Error('Unsupported category language.');
  }

  return categories[id].localized[language];
}

export function normalizeCategoryPath(pathname) {
  if (
    typeof pathname !== 'string'
    || !pathname.startsWith('/')
    || pathname.startsWith('//')
    || /[\s\\?#%]/u.test(pathname)
    || pathname.includes('//')
    || pathname.split('/').some(
      segment => segment === '.' || segment === '..'
    )
  ) {
    return null;
  }

  return pathname.endsWith('/')
    ? pathname
    : `${pathname}/`;
}

for (const id of identities) {
  for (const language of languages) {
    const localized = requireCategory(id, language);
    const pathname = normalizeCategoryPath(localized.pathname);

    if (
      pathname !== localized.pathname
      || pathname !== `/${language}/${localized.slug}/`
      || pathname.split('/').filter(Boolean).length !== 2
      || routeIndex.has(pathname)
    ) {
      throw new Error('Invalid or duplicate category pathname.');
    }

    routeIndex.set(
      pathname,
      Object.freeze({ id, language, pathname })
    );
  }
}

export function getCategoryIds() {
  return [...identities];
}

export function getPlannedCategoryPath(id, language) {
  return requireCategory(id, language).pathname;
}

export function getPlannedCategoryUrl(id, language) {
  return new URL(
    getPlannedCategoryPath(id, language),
    registry.siteUrl
  ).href;
}

export function identifyCategoryRoute(pathname) {
  const normalized = normalizeCategoryPath(pathname);

  return normalized
    ? routeIndex.get(normalized) ?? null
    : null;
}

export function canPublishCategory(state) {
  return state !== null
    && typeof state === 'object'
    && state.contentStatus === 'published'
    && state.publicationApproved === true
    && state.routeImplemented === true
    && state.enabled === true;
}

export function resolveCategoryDestination(id, language, state) {
  const pathname = getPlannedCategoryPath(id, language);

  if (!canPublishCategory(state)) {
    return null;
  }

  return {
    id,
    language,
    pathname,
    absoluteUrl: new URL(pathname, registry.siteUrl).href
  };
}

export function getPublicCategoryRoute(id, language) {
  return resolveCategoryDestination(
    id,
    language,
    requireCategory(id, language)
  );
}

export function getPublicCategoryPath(id, language) {
  return getPublicCategoryRoute(id, language)?.pathname ?? null;
}

export function getCategoryLabel(id, language) {
  return requireCategory(id, language).label;
}

export function getCategoryExperienceIds(id) {
  if (!isCategoryId(id)) {
    throw new Error('Invalid category identity.');
  }

  return [...categories[id].registeredExperienceIds];
}

export function getCategorySearchAliases(id, language) {
  return [...requireCategory(id, language).searchAliases];
}

export function getCategoryImage(id) {
  if (!isCategoryId(id)) {
    throw new Error('Invalid category identity.');
  }

  return categories[id].image;
}

export function getAvailableCategoryRoutes(language) {
  if (!languages.has(language)) {
    throw new Error('Unsupported category language.');
  }

  return identities
    .map(id => getPublicCategoryRoute(id, language))
    .filter(route => route !== null);
}

export function getPublicCategoryRedirects() {
  return Object.entries(registry.previousGeneralPaths).flatMap(([source, destination]) => {
    const target = routeIndex.get(destination);
    if (!target || normalizeCategoryPath(source) !== source || routeIndex.has(source)
      || source.split('/').filter(Boolean).length !== 2
      || source.split('/')[1] !== target.language) {
      throw new Error('Invalid previous category pathname.');
    }

    return getPublicCategoryPath(target.id, target.language)
      ? [{ ...target, source }]
      : [];
  });
}
