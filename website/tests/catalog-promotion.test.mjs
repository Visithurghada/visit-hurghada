import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildCatalogManifest, renderCatalogManifest } from "../scripts/promote-catalog-release.mjs";
import { currentCatalogBaseline, hashCatalogArtifact } from "../src/server/private-catalog-rates.ts";
import { gitCatalogRelease } from "../src/lib/catalog-release.ts";

const withChecksum = ({ id, artifact, parent, sourceProducts }) => {
  const envelope = { id, artifact, parent, sourceProducts };
  return { ...envelope, checksum: hashCatalogArtifact(envelope) };
};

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
    const destination = join(sandbox, "src/data/catalog-release.ts");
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
    await writeFile(destination, renderCatalogManifest(manifest));
    assert.deepEqual(quote(), [4501, baseline[1]]);
    await writeFile(destination, renderCatalogManifest(prior));
    assert.deepEqual(quote(), baseline);
  } finally {
    await rm(sandbox, { recursive: true, force: true });
  }
});
