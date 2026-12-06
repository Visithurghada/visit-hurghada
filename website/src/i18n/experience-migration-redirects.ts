import registry from "../data/seo-url-registry.json" with { type: "json" };
import { internationalizationConfig } from "./config.ts";
import {
  identifySeoExperienceRoute,
  isSeoMigrationActive
} from "./seo-experience-routes.mjs";
import { getPublicExperienceRoute } from "./public-experience-routes.ts";
import type { SeoPageCandidate } from "./seo-page-generation.ts";

export function resolveExperienceMigrationRedirect(
  pathname: string,
  experience: SeoPageCandidate,
  redirectActive = false
) {
  if (redirectActive !== true || experience.published !== true) return null;
  const source = identifySeoExperienceRoute(pathname);
  if (!source || source.experienceId !== experience.id || source.kind === "seo-target") return null;

  const sourceLanguage = source.language ?? internationalizationConfig.defaultLanguage;
  if (sourceLanguage !== experience.language) return null;

  const destination = getPublicExperienceRoute(experience);
  if (destination?.kind !== "seo-target" || destination.pathname === source.pathname) return null;

  return { source: source.pathname, destination: destination.pathname, status: 301 } as const;
}

export function getActiveExperienceMigrationRedirect(pathname: string, experience: SeoPageCandidate) {
  if (!isSeoMigrationActive() || !Object.hasOwn(registry.experiences, experience.id)) return null;

  return resolveExperienceMigrationRedirect(
    pathname,
    experience,
    registry.experiences[experience.id as keyof typeof registry.experiences].redirectActive
  );
}
