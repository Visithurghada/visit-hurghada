import registry from "../../src/data/category-registry.json" with { type: "json" };
import { getAvailableCategoryRoutes, getPublicCategoryRedirects } from "../../src/i18n/category-routes.mjs";

export const publishedCategoryPageCount =
  registry.supportedLanguages.flatMap(getAvailableCategoryRoutes).length + getPublicCategoryRedirects().length;
