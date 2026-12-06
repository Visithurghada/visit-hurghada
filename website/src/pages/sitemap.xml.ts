import { getAvailableCategoryRoutes } from "../i18n/category-routes.mjs";
import { internationalizationConfig, supportedLanguages } from "../i18n/config";
import { getPublishedExperiences } from "../i18n/experience-registry";
import { getPageUrl } from "../i18n/routes";
import { getEditorialRoutes } from "../i18n/editorial-routes";
import { getLegalRoutes } from "../lib/legal-documents";

export function GET() {
  const paths = supportedLanguages.flatMap(language => [
    getPageUrl("home", language),
    ...getAvailableCategoryRoutes(language).map(route => route.pathname),
    ...getEditorialRoutes(language).map(route => route.pathname),
    ...getPublishedExperiences(language).flatMap(experience =>
      experience.publicPathname ? [experience.publicPathname] : []
    )
  ]);
  paths.push(...getLegalRoutes().map(route => route.path));
  const entries = [...new Set(paths)].sort().map(path => {
    const url = new URL(path, internationalizationConfig.siteUrl).href
      .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    return `  <url><loc>${url}</loc></url>`;
  });

  return new Response([
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>'
  ].join("\n"), {
    headers: { "Content-Type": "application/xml; charset=utf-8" }
  });
}
