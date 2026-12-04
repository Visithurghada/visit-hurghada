
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  mkdtempSync,
  mkdirSync,
  cpSync,
  rmSync,
  symlinkSync,
  readFileSync,
  writeFileSync
} from 'node:fs';

import {
  dirname,
  join
} from 'node:path';

import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = fileURLToPath(
  new URL('../', import.meta.url)
);

function createWorkspace(t) {
  const workspace = mkdtempSync(
    join(dirname(root.replace(/\/$/, '')),
      '.vh-destination-regression-')
  );

  t.after(() => {
    rmSync(workspace, {
      recursive: true,
      force: true
    });
  });

  for (const name of [
    'src',
    'public',
    'integrations',
    'package.json',
    'package-lock.json',
    'astro.config.mjs',
    'tsconfig.json'
  ]) {
    cpSync(
      join(root, name),
      join(workspace, name),
      { recursive: true }
    );
  }

  symlinkSync(
    join(root, 'node_modules'),
    join(workspace, 'node_modules'),
    'dir'
  );

  const report = join(workspace, '.test-evidence');

  mkdirSync(report);

  return { workspace, report };
}

function run(workspace, report, executable, args, extra = {}) {
  try {
    return execFileSync(executable, args, {
      cwd: workspace,
      env: {
        ...process.env,
        ROOT: workspace,
        WORKDIR: workspace,
        REPORT: report,
        POLICY: report,
        ...extra
      },
      encoding: 'utf8',
      timeout: 90000,
      maxBuffer: 16 * 1024 * 1024
    });
  } catch (error) {
    throw new Error(
      [
        `Regression subprocess failed: ${executable}`,
        `Exit status: ${error.status}`,
        String(error.stdout ?? ''),
        String(error.stderr ?? '')
      ].join('\n'),
      { cause: error }
    );
  }
}

function readJson(report, name) {
  return JSON.parse(
    readFileSync(join(report, name), 'utf8')
  );
}

const fixtureConfigurator = "import os\nimport sys\nimport json\nfrom pathlib import Path\n\nworkdir = Path(os.environ[\"WORKDIR\"])\nreport = Path(os.environ[\"REPORT\"])\n\npartition = sys.argv[1]\nmigration = sys.argv[2]\n\nassert partition in {\"A\", \"B\"}\nassert migration in {\"inactive\", \"active\"}\n\nscenario = f\"{partition}-{migration}\"\n\npartitions = json.loads(\n    (report / \"publication-partitions.json\").read_text()\n)\n\npublished_ids = partitions[partition]\n\nregistry_path = (\n    workdir /\n    (report / \"registry-path.txt\").read_text().strip()\n)\n\noriginal = (\n    report / \"original-experience-registry.ts\"\n).read_text()\n\nsignature = \"\"\"export function isExperiencePublished(\n  experienceId: string\n): boolean {\n\n  return getExperiencePublicationStatus(\n    experienceId\n  ).publishable;\n}\"\"\"\n\nassert original.count(signature) == 1\n\nreplacement = \"\"\"// TEST FIXTURE ONLY.\n// Never install this publication override.\n\nconst fixturePublishedIds = new Set<string>(\n  \"\"\" + json.dumps(published_ids) + \"\"\"\n);\n\nexport function isExperiencePublished(\n  experienceId: string\n): boolean {\n  return fixturePublishedIds.has(experienceId);\n}\"\"\"\n\nfixture = original.replace(\n    signature,\n    replacement,\n    1\n)\n\nregistry_path.write_text(fixture)\n\nseo = json.loads(\n    (report / \"original-seo-registry.json\").read_text()\n)\n\nseo[\"migrationActive\"] = migration == \"active\"\n\nfor experience_id, entry in seo[\"experiences\"].items():\n    entry[\"publicationApproved\"] = (\n        experience_id in published_ids\n    )\n    entry[\"redirectActive\"] = False\n\nseo_path = workdir / \"src/data/seo-url-registry.json\"\n\nseo_path.write_text(\n    json.dumps(seo, indent=2) + \"\\n\"\n)\n\n(report / f\"{scenario}-fixture-registry.ts\").write_text(\n    fixture\n)\n\n(report / f\"{scenario}-fixture-seo.json\").write_bytes(\n    seo_path.read_bytes()\n)\n\nprint(\"PASS: Fixture configured:\", scenario)\nprint(\"  Published:\", len(published_ids))\nprint(\"  Draft:\", len(seo[\"experiences\"]) - len(published_ids))\nprint(\"  Migration active:\", seo[\"migrationActive\"])\nprint(\"  Active redirects: 0\")\n";
const runtimeValidator = "import assert from 'node:assert/strict';\n\nimport {\n  readFileSync,\n  writeFileSync\n} from 'node:fs';\n\nimport { join } from 'node:path';\nimport { createServer } from 'vite';\n\nconst report = process.env.REPORT;\nconst scenario = process.env.SCENARIO;\n\nconst seo = JSON.parse(\n  readFileSync(\n    'src/data/seo-url-registry.json',\n    'utf8'\n  )\n);\n\nconst partitions = JSON.parse(\n  readFileSync(\n    join(report, 'publication-partitions.json'),\n    'utf8'\n  )\n);\n\nconst publishedIds = new Set(\n  partitions[scenario.split('-')[0]]\n);\n\nconst registryPath = readFileSync(\n  join(report, 'registry-path.txt'),\n  'utf8'\n).trim();\n\nconst vite = await createServer({\n  configFile: false,\n  server: {\n    middlewareMode: true,\n    watch: null,\n    hmr: false\n  },\n  appType: 'custom'\n});\n\nconst observations = [];\n\nconst counts = {\n  'previous-localized': 0,\n  'seo-target': 0,\n  'wordpress-legacy': 0,\n  'null': 0\n};\n\nlet crossLanguageFallbacks = 0;\nlet publishedObservations = 0;\nlet draftObservations = 0;\nlet registryChecks = 0;\nlet defaultPolicyChecks = 0;\n\ntry {\n  const {\n    getExperienceDestination,\n    getExperienceDestinationPath,\n    createRuntimeDestinationContext\n  } = await vite.ssrLoadModule(\n    '/src/i18n/runtime-experience-destinations.ts'\n  );\n\n  const {\n    getLocalizedExperience,\n    getPublishedExperiences\n  } = await vite.ssrLoadModule(\n    '/' + registryPath\n  );\n\n  const context = createRuntimeDestinationContext();\n\n  assert.deepEqual(\n    Object.keys(context).sort(),\n    ['getPublicRoute', 'isLegacyAvailable']\n  );\n\n  for (const language of ['en', 'de']) {\n    const catalogue = getPublishedExperiences(language);\n\n    assert.equal(catalogue.length, 8);\n\n    assert.deepEqual(\n      catalogue.map(item => item.id).sort(),\n      [...publishedIds].sort()\n    );\n\n    for (const [experienceId, entry] of Object.entries(\n      seo.experiences\n    )) {\n      const published = publishedIds.has(experienceId);\n\n      assert.equal(\n        entry.publicationApproved,\n        published\n      );\n\n      const localized = getLocalizedExperience(\n        experienceId,\n        language\n      );\n\n      const preview = getLocalizedExperience(\n        experienceId,\n        language,\n        { preview: true }\n      );\n\n      assert.ok(preview);\n\n      assert.equal(\n        preview.published,\n        published\n      );\n\n      const expectedPublicPath = published\n        ? (\n          seo.migrationActive\n            ? entry.localized[language].pathname\n            : entry.localized[language].previousPath\n        )\n        : null;\n\n      assert.equal(\n        preview.publicPathname,\n        expectedPublicPath\n      );\n\n      if (published) {\n        assert.ok(localized);\n\n        assert.equal(\n          localized.publicPathname,\n          expectedPublicPath\n        );\n      } else {\n        assert.equal(localized, null);\n      }\n\n      assert.equal(\n        context.getPublicRoute(\n          experienceId,\n          language\n        )?.pathname ?? null,\n        expectedPublicPath\n      );\n\n      registryChecks += 1;\n\n      for (const policy of [\n        'disabled',\n        'same-language',\n        'allow-english'\n      ]) {\n        let expected = null;\n\n        if (published) {\n          expected = {\n            experienceId,\n            requestedLanguage: language,\n            destinationLanguage: language,\n            pathname: expectedPublicPath,\n            absoluteUrl: seo.siteUrl + expectedPublicPath,\n            kind: seo.migrationActive\n              ? 'seo-target'\n              : 'previous-localized',\n            languageMatched: true\n          };\n\n          publishedObservations += 1;\n        } else {\n          draftObservations += 1;\n\n          const legacyPermitted =\n            policy === 'allow-english' ||\n            (\n              policy === 'same-language' &&\n              language === 'en'\n            );\n\n          if (entry.legacyPath && legacyPermitted) {\n            expected = {\n              experienceId,\n              requestedLanguage: language,\n              destinationLanguage: 'en',\n              pathname: entry.legacyPath,\n              absoluteUrl: seo.siteUrl + entry.legacyPath,\n              kind: 'wordpress-legacy',\n              languageMatched: language === 'en'\n            };\n          }\n        }\n\n        const actual = getExperienceDestination(\n          experienceId,\n          language,\n          policy\n        );\n\n        assert.deepEqual(\n          actual,\n          expected,\n          `${scenario}:${experienceId}:${language}:${policy}`\n        );\n\n        assert.equal(\n          getExperienceDestinationPath(\n            experienceId,\n            language,\n            policy\n          ),\n          expected?.pathname ?? null\n        );\n\n        if (policy === 'same-language') {\n          assert.deepEqual(\n            getExperienceDestination(\n              experienceId,\n              language\n            ),\n            expected\n          );\n\n          assert.equal(\n            getExperienceDestinationPath(\n              experienceId,\n              language\n            ),\n            expected?.pathname ?? null\n          );\n\n          defaultPolicyChecks += 1;\n        }\n\n        if (actual) {\n          assert.ok(!actual.pathname.startsWith('/dev/'));\n\n          assert.equal(\n            new URL(actual.absoluteUrl).origin,\n            seo.siteUrl\n          );\n\n          if (!published) {\n            assert.equal(\n              actual.kind,\n              'wordpress-legacy'\n            );\n          }\n\n          if (!actual.languageMatched) {\n            assert.equal(policy, 'allow-english');\n            assert.equal(language, 'de');\n            assert.equal(actual.destinationLanguage, 'en');\n\n            crossLanguageFallbacks += 1;\n          }\n        }\n\n        counts[actual?.kind ?? 'null'] += 1;\n\n        observations.push({\n          scenario,\n          experienceId,\n          language,\n          published,\n          fallbackPolicy: policy,\n          expectedDestination: expected,\n          actualDestination: actual,\n          passed: true\n        });\n      }\n    }\n  }\n\n  assert.equal(observations.length, 96);\n  assert.equal(registryChecks, 32);\n  assert.equal(defaultPolicyChecks, 32);\n  assert.equal(publishedObservations, 48);\n  assert.equal(draftObservations, 48);\n\n  const nativePublished = publishedIds.has('vh-000001');\n\n  const expectedLegacy = nativePublished ? 24 : 21;\n\n  assert.deepEqual(counts, {\n    'previous-localized': seo.migrationActive ? 0 : 48,\n    'seo-target': seo.migrationActive ? 48 : 0,\n    'wordpress-legacy': expectedLegacy,\n    'null': 48 - expectedLegacy\n  });\n\n  assert.equal(\n    crossLanguageFallbacks,\n    nativePublished ? 8 : 7\n  );\n\n  const summary = {\n    scenario,\n    migrationActive: seo.migrationActive,\n    publishedExperiences: 8,\n    draftExperiences: 8,\n    runtimeObservations: observations.length,\n    registryChecks,\n    defaultPolicyChecks,\n    publishedObservations,\n    draftObservations,\n    destinationCounts: counts,\n    crossLanguageFallbacks,\n    incorrectDestinations: 0,\n    unauthorizedDraftLocalizedDestinations: 0,\n    developmentPreviewDestinations: 0,\n    passed: true\n  };\n\n  writeFileSync(\n    join(report, `${scenario}-observations.json`),\n    JSON.stringify(observations, null, 2) + '\\n'\n  );\n\n  writeFileSync(\n    join(report, `${scenario}-summary.json`),\n    JSON.stringify(summary, null, 2) + '\\n'\n  );\n\n  console.log(JSON.stringify(summary, null, 2));\n\n  console.log(\n    `PASS: All 96 runtime observations: ${scenario}`\n  );\n\n} finally {\n  await vite.close();\n}\n";
const partitions = {"A": ["11464", "11636", "11714", "11809", "11851", "11882", "11917", "3072"], "B": ["11535", "11683", "11728", "11821", "11857", "11911", "12718", "vh-000001"]};
const registryPath = "src/i18n/experience-registry.ts";


test('mixed-publication runtime destination regression',
  { timeout: 480000 }, async t => {

    const { workspace, report } = createWorkspace(t);

    writeFileSync(
      join(report, 'publication-partitions.json'),
      JSON.stringify(partitions)
    );

    writeFileSync(
      join(report, 'registry-path.txt'),
      registryPath + '\n'
    );

    cpSync(
      join(workspace, registryPath),
      join(report, 'original-experience-registry.ts')
    );

    cpSync(
      join(workspace, 'src/data/seo-url-registry.json'),
      join(report, 'original-seo-registry.json')
    );

    writeFileSync(
      join(report, 'configure-fixture.py'),
      fixtureConfigurator
    );

    writeFileSync(
      join(workspace, 'validate-mixed-destinations.mjs'),
      runtimeValidator
    );

    const totals = {
      'previous-localized': 0,
      'seo-target': 0,
      'wordpress-legacy': 0,
      'null': 0
    };

    let observations = 0;
    let registryChecks = 0;
    let defaultPolicyChecks = 0;
    let crossLanguageFallbacks = 0;

    const coverage = new Set();

    for (const partition of ['A', 'B']) {
      for (const migration of ['inactive', 'active']) {

        const scenario = `${partition}-${migration}`;

        await t.test(scenario, () => {

          run(
            workspace,
            report,
            'python3',
            [
              join(report, 'configure-fixture.py'),
              partition,
              migration
            ]
          );

          const output = run(
            workspace,
            report,
            process.execPath,
            ['validate-mixed-destinations.mjs'],
            { SCENARIO: scenario }
          );

          const result = readJson(
            report,
            `${scenario}-summary.json`
          );

          assert.equal(result.passed, true);
          assert.equal(result.runtimeObservations, 96);
          assert.equal(result.registryChecks, 32);
          assert.equal(result.defaultPolicyChecks, 32);
          assert.equal(result.publishedObservations, 48);
          assert.equal(result.draftObservations, 48);
          assert.equal(result.incorrectDestinations, 0);

          assert.equal(
            result.unauthorizedDraftLocalizedDestinations,
            0
          );

          assert.equal(
            result.developmentPreviewDestinations,
            0
          );

          const rows = readJson(
            report,
            `${scenario}-observations.json`
          );

          assert.equal(rows.length, 96);

          for (const row of rows) {
            assert.equal(row.passed, true);

            assert.deepEqual(
              row.actualDestination,
              row.expectedDestination
            );

            const identity = JSON.stringify([
              row.experienceId,
              row.language,
              row.published,
              result.migrationActive,
              row.fallbackPolicy
            ]);

            assert.ok(!coverage.has(identity));

            coverage.add(identity);
          }

          for (const kind of Object.keys(totals)) {
            totals[kind] += result.destinationCounts[kind];
          }

          observations += result.runtimeObservations;
          registryChecks += result.registryChecks;
          defaultPolicyChecks += result.defaultPolicyChecks;
          crossLanguageFallbacks += result.crossLanguageFallbacks;

          assert.ok(output.includes(
            `PASS: All 96 runtime observations: ${scenario}`
          ));
        });
      }
    }

    assert.equal(observations, 384);
    assert.equal(coverage.size, 384);
    assert.equal(registryChecks, 128);
    assert.equal(defaultPolicyChecks, 128);
    assert.equal(crossLanguageFallbacks, 30);

    assert.deepEqual(totals, {
      'previous-localized': 96,
      'seo-target': 96,
      'wordpress-legacy': 90,
      'null': 102
    });

    console.log(
      'PASS: 384 mixed-publication runtime observations'
    );
  }
);
