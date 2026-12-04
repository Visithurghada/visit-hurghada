import {
  isSupportedLanguage,
  internationalizationConfig,
} from './config.ts';

import type { Language } from './config.ts';

import {
  getPlannedCategoryPath
} from './category-routes.mjs';

export const pageRoutes = {
  home: {
    en: '/en/',
    de: '/de/',
  },
  activities: {
    en: getPlannedCategoryPath('activities', 'en'),
    de: getPlannedCategoryPath('activities', 'de'),
  },
  tours: {
    en: getPlannedCategoryPath('tours', 'en'),
    de: getPlannedCategoryPath('tours', 'de'),
  },
  hotels: {
    en: getPlannedCategoryPath('hotels', 'en'),
    de: getPlannedCategoryPath('hotels', 'de'),
  },
  transfers: {
    en: getPlannedCategoryPath('transfers', 'en'),
    de: getPlannedCategoryPath('transfers', 'de'),
  },
  diving: {
    en: getPlannedCategoryPath('diving', 'en'),
    de: getPlannedCategoryPath('diving', 'de'),
  },
  guide: {
    en: getPlannedCategoryPath('guide', 'en'),
    de: getPlannedCategoryPath('guide', 'de'),
  },
  checkout: {
    en: '/en/checkout/',
    de: '/de/checkout/',
  },
} as const;

export type PageId = keyof typeof pageRoutes;

export function isPageId(
  value: unknown
): value is PageId {
  return typeof value === 'string' &&
    Object.hasOwn(pageRoutes, value);
}

export function getPageUrl(
  page: PageId,
  language: Language
): string {
  if (!isPageId(page)) {
    throw new Error('Unsupported page identifier.');
  }

  if (!isSupportedLanguage(language)) {
    throw new Error('Unsupported language.');
  }

  return pageRoutes[page][language];
}

export function getAbsolutePageUrl(
  page: PageId,
  language: Language
): string {
  return new URL(
    getPageUrl(page, language),
    internationalizationConfig.siteUrl
  ).href;
}

export function normalizePathname(
  pathname: string
): string {
  if (
    typeof pathname !== 'string' ||
    !pathname.startsWith('/') ||
    pathname.startsWith('//') ||
    /[?#\\\s]/.test(pathname)
  ) {
    throw new Error('Invalid pathname.');
  }

  if (pathname === '/') return '/';

  return pathname.replace(/\/+$/, '') + '/';
}

export function identifyPage(
  pathname: string
): PageId | null {
  const normalized = normalizePathname(pathname);

  if (normalized === '/') return 'home';

  for (const page of Object.keys(pageRoutes) as PageId[]) {
    const routes = pageRoutes[page];

    if (
      routes.en === normalized ||
      routes.de === normalized
    ) {
      return page;
    }
  }

  return null;
}

export function getEquivalentPageUrl(
  pathname: string,
  language: Language
): string | null {
  const page = identifyPage(pathname);

  return page
    ? getPageUrl(page, language)
    : null;
}
