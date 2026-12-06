import pages from "../data/editorial/pages.json" with { type: "json" };
import legal from "../data/legal/manifest.json" with { type: "json" };
import { getCategoryIds, getPlannedCategoryPath } from "./category-routes.mjs";
import { defaultLanguage, internationalizationConfig, supportedLanguages, type Language } from "./config.ts";

interface EditorialLocalization {
  slug: string;
  title: string;
  description: string;
  publicationApproved: boolean;
  sections?: { heading: string; paragraphs: string[] }[];
}

interface EditorialPage {
  sourceId: number;
  sourcePath: string;
  kind: "page" | "contact" | "faq" | "blog" | "article";
  redirectApproved: boolean;
  localized: Partial<Record<Language, EditorialLocalization>>;
}

const catalogue = pages as Record<string, EditorialPage>;
const usedPaths = new Set([
  ...legal.documents.flatMap(document => supportedLanguages.map(language => document[language].path)),
  ...supportedLanguages.flatMap(language => [
    `/${language}/checkout/`, ...getCategoryIds().map(id => getPlannedCategoryPath(id, language))
  ])
]);
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const routes = Object.entries(catalogue).flatMap(([id, page]) => {
  const legacySlug = page.sourcePath.slice(1, -1);
  if (!slugPattern.test(id) || id === "index" || !slugPattern.test(legacySlug)
    || page.sourcePath !== `/${legacySlug}/` || usedPaths.has(page.sourcePath)
    || supportedLanguages.some(language => language === legacySlug) || legacySlug === "trip") {
    throw new Error(`Invalid editorial source route: ${id}`);
  }
  usedPaths.add(page.sourcePath);

  return supportedLanguages.flatMap(language => {
    const localized = page.localized[language];
    if (!localized) return [];

    const pathname = `/${language}/${localized.slug}/`;
    if (!slugPattern.test(localized.slug) || usedPaths.has(pathname) || !localized.title.trim()
      || !localized.description.trim() || ((page.kind === "page" || page.kind === "faq" || page.kind === "article")
        && !localized.sections?.some(section => section.paragraphs.some(paragraph => paragraph.trim())))) {
      throw new Error(`Invalid or duplicate editorial route: ${pathname}`);
    }

    usedPaths.add(pathname);
    return [{
      ...localized, id, language, kind: page.kind, pathname,
      absoluteUrl: new URL(pathname, internationalizationConfig.siteUrl).href,
      previewPath: `/dev/content/${language}/${id}/`,
      sourcePath: page.sourcePath,
      redirectApproved: page.redirectApproved
    }];
  });
});

export type EditorialRoute = typeof routes[number];

export function getEditorialRoutes(language: Language, preview = false) {
  return routes.filter(route => route.language === language && (preview || route.publicationApproved === true));
}

export function getEditorialRoute(id: string, language: Language, preview = false) {
  return getEditorialRoutes(language, preview).find(route => route.id === id) ?? null;
}

export function findEditorialRoute(pathname: string, preview = false) {
  const normalized = pathname.endsWith("/") ? pathname : pathname + "/";
  return routes.find(route => preview && route.previewPath === normalized
    || route.publicationApproved === true && (route.pathname === normalized
      || route.language === defaultLanguage && route.redirectApproved === true && route.sourcePath === normalized)) ?? null;
}

export function getEditorialRedirects() {
  return getEditorialRoutes(defaultLanguage).filter(route => route.redirectApproved === true);
}
