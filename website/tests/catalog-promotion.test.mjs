import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildCatalogManifest } from "../scripts/promote-catalog-release.mjs";
import { currentCatalogBaseline, hashCatalogArtifact } from "../src/server/private-catalog-rates.ts";
import { getCatalogRate, parseRateProposal } from "../src/server/admin-pricing-catalog.ts";
import { validateExperienceContent } from "../src/i18n/experience-content-validation.ts";
import { ratesOverlap } from "../src/lib/catalog-release-rates.ts";
import { gitCatalogRelease } from "../src/lib/catalog-release.ts";

const withChecksum = ({ id, artifact, parent, sourceProducts }) => {
  const envelope = { id, artifact, parent, sourceProducts };
  return { ...envelope, checksum: hashCatalogArtifact(envelope) };
};

test("the Git manifest retains base identities, publication fields and valid price scopes", async () => {
  const { products, productRevisions, rates } = gitCatalogRelease;
  for (const [id, locales] of Object.entries(products)) {
    assert.match(id, /^(?:[0-9]+|vh-[0-9]+)$/);
    assert.ok(Number.isSafeInteger(productRevisions?.[id]) && productRevisions[id] > 0);
    for (const language of ["en", "de"]) {
      const current = locales[language];
      const original = JSON.parse(await readFile(new URL(`../src/data/experiences/${language}/${id}.json`, import.meta.url), "utf8"));
      const result = validateExperienceContent(current, id, language);
      assert.ok(result.valid && (original.status !== "published" || result.complete));
      for (const field of ["status", "version", "seo", "imageAlt", "whatToBring", "faqs", "modeSpecificServices"]) {
        assert.deepEqual(current[field], original[field]);
      }
    }
  }
  for (const [index, rate] of rates.entries()) {
    const source = getCatalogRate(rate.id);
    assert.ok(source && Number.isSafeInteger(rate.revision) && rate.revision > 0);
    const proposal = parseRateProposal(new URLSearchParams({
      currency: rate.currency, minorUnits: String(rate.minorUnits), effectiveFrom: rate.effectiveFrom,
      effectiveThrough: rate.effectiveThrough ?? "", departureTime: rate.departureTime ?? ""
    }), source);
    assert.ok(proposal);
    assert.ok(!rates.slice(0, index).some(prior => ratesOverlap(rate, prior)));
  }
});

test("validates a scoped release, uses it for checkout and restores the previous amount on rollback", async () => {
  const prior = gitCatalogRelease;
  const effective = "2030-07-14";
  const rate = { id: "transfer:airport:hurghada:sedan", revision: 1, currency: "EUR", minorUnits: 4501,
    effectiveFrom: effective, effectiveThrough: effective, departureTime: null };
  const envelope = { id: "77777777-7777-7777-7777-777777777777", parent: prior.id, sourceProducts: {},
    artifact: { schema: 1, rulesBaseline: currentCatalogBaseline, products: [], rates: [rate] } };
  const exported = withChecksum(envelope);
  const manifest = await buildCatalogManifest(exported);
  assert.deepEqual(await buildCatalogManifest(exported), manifest);
  assert.ok(manifest.rates.some(candidate => candidate.minorUnits === 4501));
  await assert.rejects(() => buildCatalogManifest({ ...exported, checksum: "invalid" }), /altered/);
  await assert.rejects(() => buildCatalogManifest(withChecksum({ ...envelope, parent: "changed" })), /stale/);
  await assert.rejects(() => buildCatalogManifest(withChecksum({ ...envelope,
    artifact: { ...envelope.artifact, rates: [rate, { ...rate, revision: 2 }] } })), /overlapping/);

  const sandbox = await mkdtemp(join(tmpdir(), "vh-promotion-test-"));
  try {
    await cp(new URL("../src/", import.meta.url), join(sandbox, "src"), { recursive: true });
    await cp(new URL("../scripts/promote-catalog-release.mjs", import.meta.url),
      join(sandbox, "scripts/promote-catalog-release.mjs"));
    const git = (...args) => execFileSync("git", args, { cwd: sandbox, stdio: "pipe" });
    git("init", "--initial-branch=feature/promotion-fixture");
    git("add", "src/data/catalog-release.ts");
    git("-c", "user.name=Catalog Fixture", "-c", "user.email=fixture@example.test", "commit", "-m", "Record baseline");
    const exportPath = join(sandbox, "release.json");
    await writeFile(exportPath, JSON.stringify(exported));
    const promote = () => execFileSync(process.execPath, ["scripts/promote-catalog-release.mjs", exportPath],
      { cwd: sandbox, stdio: "pipe" });
    const quote = () => JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", `
      import {quotePrivateTransfer} from "./src/lib/private-transfers.ts";
      const selection = { from: "airport", to: "hurghada", trip: "one-way", vehicle: "sedan",
        passengers: 1, suitcases: 1, outbound: { dateTime: "${effective}T13:00",
          pickup: "Airport terminal", dropoff: "Example Hotel", flightNumber: "EX123" } };
      console.log(JSON.stringify([quotePrivateTransfer(selection, undefined, new Date("2030-06-01")).totalCents,
        quotePrivateTransfer({ ...selection, outbound: { ...selection.outbound, dateTime: "2030-07-15T13:00" } },
          undefined, new Date("2030-06-01")).totalCents]));
    `], { cwd: sandbox, encoding: "utf8" }));
    const baseline = quote();
    const lockPath = join(sandbox, "src/data/.catalog-release.lock");
    await writeFile(lockPath, "");
    assert.throws(promote, /EEXIST/);
    await rm(lockPath);
    promote();
    assert.throws(promote, /stale release export/);
    assert.deepEqual(quote(), [4501, baseline[1]]);
    git("restore", "src/data/catalog-release.ts");
    assert.deepEqual(quote(), baseline);
  } finally {
    await rm(sandbox, { recursive: true, force: true });
  }
});
