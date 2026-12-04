import {
  isSupportedLanguage,
  internationalizationConfig,
} from './config.ts';

import type { Language } from './config.ts';

export const pageRoutes = {
  home: {
    en: '/en/',
    de: '/de/',
  },
  activities: {
    en: '/en/activities/',
    de: '/de/aktivitaeten/',
  },
  tours: {
    en: '/en/tours/',
    de: '/de/touren/',
  },
  hotels: {
    en: '/en/hotels/',
    de: '/de/hotels/',
  },
  transfers: {
    en: '/en/transfers/',
    de: '/de/flughafentransfer/',
  },
  diving: {
    en: '/en/diving/',
    de: '/de/tauchen/',
  },
  guide: {
    en: '/en/guide/',
    de: '/de/reisefuehrer/',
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
