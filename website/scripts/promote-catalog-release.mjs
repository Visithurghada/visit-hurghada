import { execFileSync } from "node:child_process";
import { open, readFile, rename, rm, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { getCategoryExperienceIds } from "../src/i18n/category-routes.mjs";
import { validateExperienceContent } from "../src/i18n/experience-content-validation.ts";
import { gitCatalogRelease } from "../src/lib/catalog-release.ts";
import { ratesOverlap } from "../src/lib/catalog-release-rates.ts";
import { getCatalogRate, parseRateProposal } from "../src/server/admin-pricing-catalog.ts";
import { currentCatalogBaseline, hashCatalogArtifact } from "../src/server/private-catalog-rates.ts";
import metadata from "../src/data/experiences/metadata.json" with { type: "json" };

const languages = ["en", "de"];
const categories = ["activities", "tours", "diving"];
const isRevision = value => Number.isSafeInteger(value) && value > 0;
const lines = text => text.split("\n").map(line => line.trim()).filter(Boolean);
const sorted = object => Object.fromEntries(Object.entries(object).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
const scope = rate => JSON.stringify([rate.id, rate.effectiveFrom, rate.effectiveThrough, rate.departureTime]);

function assertValid(condition, error) {
  if (!condition) throw new Error(error);
}

async function currentProduct(id) {
  if (Object.hasOwn(gitCatalogRelease.products, id)) {
    return languages.map(language => gitCatalogRelease.products[id][language]);
  }
  return Promise.all(languages.map(async language => JSON.parse(await readFile(
    new URL(`../src/data/experiences/${language}/${id}.json`, import.meta.url), "utf8"))));
}

function promoteCopy(source, draft) {
  const copy = draft.locales?.[source.language];
  const fields = ["title", "description", "highlights", "itinerary", "included", "excluded", "requirements", "pickup"];
  assertValid(copy && fields.every(field => typeof copy[field] === "string" && copy[field].length <= (field === "title" ? 160 : 3000))
    && !copy.pickup, "Invalid localized copy or pickup change requires separate review");
  const [shortDescription, ...overview] = copy.description.split(/\n\s*\n/).map(text => text.trim()).filter(Boolean);
  const itinerary = lines(copy.itinerary).map((line, index) => {
    const delimiter = line.indexOf(" | ");
    assertValid(delimiter > 0 && line.slice(delimiter + 3).trim(), "Malformed itinerary entry");
    return { id: source.itinerary[index]?.id ?? `release-stop-${index + 1}`,
      title: line.slice(0, delimiter).trim(), description: line.slice(delimiter + 3).trim() };
  });
  const result = {
    ...source, title: copy.title.trim(), shortDescription, overview,
    highlights: lines(copy.highlights), itinerary, included: lines(copy.included),
    excluded: lines(copy.excluded), importantInformation: lines(copy.requirements)
  };
  const validation = validateExperienceContent(result, source.experienceId, source.language);
  assertValid(validation.valid && (source.status !== "published" || validation.complete), "Invalid promoted experience content");
  return result;
}

export async function buildCatalogManifest(exported) {
  const { id, artifact, parent, sourceProducts, checksum } = exported;
  assertValid(typeof id === "string" && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(id)
    && id !== parent && parent === gitCatalogRelease.id && artifact?.schema === 1
    && artifact.rulesBaseline === currentCatalogBaseline && Array.isArray(artifact.products)
    && Array.isArray(artifact.rates) && artifact.products.length <= 150 && artifact.rates.length <= 150
    && artifact.products.length + artifact.rates.length > 0
    && checksum === hashCatalogArtifact({ id, artifact, parent, sourceProducts }), "Invalid, altered or stale release export");

  const products = { ...gitCatalogRelease.products };
  const productRevisions = { ...gitCatalogRelease.productRevisions };
  const seen = new Set();
  for (const { id: productId, revision, draft } of artifact.products) {
    const shared = Object.hasOwn(metadata.experiences, productId) && metadata.experiences[productId];
    const category = categories.find(value => getCategoryExperienceIds(value).includes(productId));
    assertValid(shared && category && !seen.has(productId) && isRevision(revision) && draft?.status === "review"
      && draft.category === category && draft.durationMinutes === (shared.durationMinutes ?? null)
      && draft.image === ([shared.image, ...shared.gallery].find(Boolean) ?? null),
    "Unsupported product identity, metadata change or duplicate product");
    seen.add(productId);
    productRevisions[productId] = revision;
    const entries = await currentProduct(productId);
    assertValid(sourceProducts?.[productId] === hashCatalogArtifact(entries), "Source product changed since export");
    products[productId] = Object.fromEntries(entries.map(source => [source.language, promoteCopy(source, draft)]));
  }

  const rates = new Map(gitCatalogRelease.rates.map(rate => [scope(rate), rate]));
  const submitted = [];
  for (const rate of artifact.rates) {
    const source = getCatalogRate(rate.id);
    const proposal = source && parseRateProposal(new URLSearchParams({
      currency: rate.currency, minorUnits: String(rate.minorUnits), effectiveFrom: rate.effectiveFrom,
      effectiveThrough: rate.effectiveThrough ?? "", departureTime: rate.departureTime ?? ""
    }), source);
    assertValid(proposal && isRevision(rate.revision) && !submitted.some(other => ratesOverlap(rate, other)), "Invalid or overlapping approved rate");
    submitted.push(rate);
    const key = scope(rate);
    assertValid(![...rates].some(([priorKey, prior]) => priorKey !== key && ratesOverlap(rate, prior)), "Rate conflicts with the Git catalog");
    rates.set(key, { id: rate.id, revision: rate.revision, ...proposal });
  }
  return { schema: 1, id, parent, artifactHash: checksum, productRevisions: sorted(productRevisions), products: sorted(products),
    rates: [...rates.keys()].sort().map(key => rates.get(key)) };
}

export function renderCatalogManifest({ products, rates, ...identity }) {
  return `import type { GitCatalogRelease } from "../lib/catalog-release.ts";

export const identity = ${JSON.stringify(identity, null, 2)} satisfies Pick<GitCatalogRelease, "schema" | "id" | "parent" | "artifactHash" | "productRevisions">;
export const products: GitCatalogRelease["products"] = ${JSON.stringify(products, null, 2)};
export const rates: GitCatalogRelease["rates"] = ${JSON.stringify(rates, null, 2)};
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [file, ...rest] = process.argv.slice(2);
  assertValid(file && rest.length === 0, "Usage: node scripts/promote-catalog-release.mjs <export.json>");
  const branch = execFileSync("git", ["branch", "--show-current"], { cwd: new URL("../", import.meta.url), encoding: "utf8" }).trim();
  assertValid(branch.startsWith("feature/"), "Prepare a feature branch for Git review");
  const destination = new URL("../src/data/catalog-release.ts", import.meta.url);
  const temporary = new URL(`./.catalog-release-${randomUUID()}.tmp`, destination);
  const lockPath = new URL("./.catalog-release.lock", destination);
  const lock = await open(lockPath, "wx", 0o600);
  try {
    const { identity, products, rates } = await import(destination.href + "?lock=" + randomUUID());
    assertValid(hashCatalogArtifact({ ...identity, products, rates }) === hashCatalogArtifact(gitCatalogRelease),
      "The working catalog changed while acquiring the lock");
    const manifest = await buildCatalogManifest(JSON.parse(await readFile(file, "utf8")));
    await writeFile(temporary, renderCatalogManifest(manifest), { flag: "wx" });
    await rename(temporary, destination);
  } finally {
    await lock.close();
    await Promise.all([rm(temporary, { force: true }), rm(lockPath)]);
  }
}
