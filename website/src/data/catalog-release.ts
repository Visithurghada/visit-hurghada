import type { GitCatalogRelease } from "../lib/catalog-release.ts";

export const identity = { schema: 1, id: null } satisfies Pick<GitCatalogRelease, "schema" | "id" | "parent" | "artifactHash" | "productRevisions">;
export const products: GitCatalogRelease["products"] = {};
export const rates: GitCatalogRelease["rates"] = [];
