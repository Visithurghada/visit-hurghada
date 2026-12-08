import { identity, products, rates } from "../data/catalog-release.ts";
import type { ExperienceContent } from "../i18n/experience-content.ts";
import type { ReleasedRate } from "./catalog-release-rates.ts";

export interface GitCatalogRelease {
  schema: 1;
  id: string | null;
  parent?: string | null;
  artifactHash?: string;
  productRevisions?: Record<string, number>;
  products: Record<string, { en: ExperienceContent; de: ExperienceContent }>;
  rates: ReleasedRate[];
}

export const gitCatalogRelease = { ...identity, products, rates };
