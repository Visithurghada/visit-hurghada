import { publishedCategoryPageCount } from './fixtures/published-category-page-count.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs';

import {
  dirname,
  join,
  resolve
} from 'node:path';

import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '..'
);

const partitions = {
  "partitionA": {
    "published": [
      "11464",
      "11636",
      "11714",
      "11809",
      "11851",
      "11882",
      "11917",
      "3072"
    ],
    "draft": [
      "11535",
      "11683",
      "11728",
      "11821",
      "11857",
      "11911",
      "12718",
      "vh-000001"
    ],
    "publishedCategories": {
      "attraction": 1,
      "horse-riding": 1,
      "culture": 2,
      "city-tour": 1,
      "water-sports": 1,
      "island": 1,
      "desert-safari": 1
    },
    "draftCategories": {
      "desert-safari": 2,
      "diving-liveaboard": 1,
      "city-tour": 1,
      "snorkeling": 1,
      "island": 2,
      "wildlife": 1
    }
  },
  "partitionB": {
    "published": [
      "11535",
      "11683",
      "11728",
      "11821",
      "11857",
      "11911",
      "12718",
      "vh-000001"
    ],
    "draft": [
      "11464",
      "11636",
      "11714",
      "11809",
      "11851",
      "11882",
      "11917",
      "3072"
    ],
    "publishedCategories": {
      "desert-safari": 2,
      "diving-liveaboard": 1,
      "city-tour": 1,
      "snorkeling": 1,
      "island": 2,
      "wildlife": 1
    },
    "draftCategories": {
      "attraction": 1,
      "horse-riding": 1,
      "culture": 2,
      "city-tour": 1,
      "water-sports": 1,
      "island": 1,
      "desert-safari": 1
    }
  }
};

const configureSource = "import os\nimport sys\nimport json\nfrom pathlib import Path\n\nworkspace = Path(os.environ[\"WORKDIR\"])\nreport = Path(os.environ[\"REPORT\"])\n\npartition_name = sys.argv[1]\nmigration_active = sys.argv[2] == \"active\"\n\npartitions = json.loads(\n    (report / \"publication-partitions.json\").read_text()\n)\n\npartition = partitions[partition_name]\n\npublished = set(partition[\"published\"])\ndraft = set(partition[\"draft\"])\n\nassert len(published) == 8\nassert len(draft) == 8\nassert not published & draft\n\nregistry = json.loads(\n    (report / \"original-seo-url-registry.json\").read_text()\n)\n\nassert published | draft == set(registry[\"experiences\"])\n\nregistry[\"migrationActive\"] = migration_active\n\nfor id, entry in registry[\"experiences\"].items():\n    entry[\"publicationApproved\"] = id in published\n    entry[\"redirectActive\"] = False\n\nregistry_file = (\n    workspace / \"src/data/seo-url-registry.json\"\n)\n\nregistry_file.write_text(\n    json.dumps(registry, indent=2) + \"\\n\"\n)\n\nsource = (\n    report / \"original-experience-registry.ts\"\n).read_text()\n\noriginal = \"\"\"export function isExperiencePublished(\n  experienceId: string\n): boolean {\n\n  return getExperiencePublicationStatus(\n    experienceId\n  ).publishable;\n}\"\"\"\n\nreplacement = \"\"\"// TEST FIXTURE ONLY.\n// Never install this publication override.\nconst fixturePublishedIds = new Set<string>(\n  \"\"\" + json.dumps(sorted(published)) + \"\"\"\n);\n\nexport function isExperiencePublished(\n  experienceId: string\n): boolean {\n  return fixturePublishedIds.has(experienceId);\n}\"\"\"\n\nassert source.count(original) == 1\n\nmodified = source.replace(original, replacement)\n\nassert modified.replace(replacement, original) == source\n\nregistry_source = (\n    workspace / \"src/i18n/experience-registry.ts\"\n)\n\nregistry_source.write_text(modified)\n\nscenario = (\n    partition_name + \"-\" + sys.argv[2]\n)\n\n(report / f\"{scenario}-fixture-registry.ts\").write_text(\n    modified\n)\n\n(report / f\"{scenario}-fixture-seo.json\").write_text(\n    json.dumps(registry, indent=2) + \"\\n\"\n)\n\nprint(\"Scenario:\", scenario)\nprint(\"Published IDs:\", sorted(published))\nprint(\"Draft IDs:\", sorted(draft))\nprint(\"Migration active:\", migration_active)\n\nprint(\"PASS: Only publication decision overridden\")\nprint(\"PASS: Original registry selection functions retained\")\nprint(\"PASS: All fixture redirects disabled\")\n";
const validateSource = "import os\nimport sys\nimport json\nfrom pathlib import Path\nfrom html.parser import HTMLParser\nfrom collections import Counter\n\nroot = Path(os.environ[\"ROOT\"])\nworkspace = Path(os.environ[\"WORKDIR\"])\nreport = Path(os.environ[\"REPORT\"])\n\npartition_name = sys.argv[1]\nmigration = sys.argv[2]\nactive = migration == \"active\"\n\nscenario = f\"{partition_name}-{migration}\"\n\ndirectory = workspace / f\"dist-{scenario}\"\n\npartition = json.loads(\n    (report / \"publication-partitions.json\").read_text()\n)[partition_name]\n\npublished = set(partition[\"published\"])\ndraft = set(partition[\"draft\"])\n\nregistry = json.loads(\n    (workspace / \"src/data/seo-url-registry.json\").read_text()\n)\n\npath_key = \"pathname\" if active else \"previousPath\"\n\nother_key = (\n    \"previousPath\" if active else \"pathname\"\n)\n\nexpected = {}\nexcluded = set()\ndraft_paths = set()\n\nfor id, entry in registry[\"experiences\"].items():\n    for language, localized in entry[\"localized\"].items():\n\n        if id in published:\n            expected[localized[path_key]] = (\n                id,\n                language\n            )\n\n            excluded.add(localized[other_key])\n\n        else:\n            for key in [\"previousPath\", \"pathname\"]:\n                excluded.add(localized[key])\n                draft_paths.add(localized[key])\n\nassert len(expected) == 16\nassert len(excluded) == 48\nassert len(draft_paths) == 32\n\ndef html_path(pathname):\n    return (\n        directory /\n        pathname.strip(\"/\") /\n        \"index.html\"\n    )\n\nclass RecommendationParser(HTMLParser):\n\n    void = {\n        \"area\", \"base\", \"br\", \"col\", \"embed\",\n        \"hr\", \"img\", \"input\", \"link\", \"meta\",\n        \"param\", \"source\", \"track\", \"wbr\"\n    }\n\n    def __init__(self):\n        super().__init__(convert_charrefs=True)\n        self.stack = []\n        self.links = []\n        self.grids = 0\n        self.language = None\n\n    def handle_starttag(self, tag, attrs):\n\n        attrs = dict(attrs)\n\n        if tag == \"html\":\n            self.language = attrs.get(\"lang\")\n\n        parent_active = (\n            self.stack[-1][1]\n            if self.stack else False\n        )\n\n        is_grid = (\n            \"recommendation-grid\"\n            in attrs.get(\"class\", \"\").split()\n        )\n\n        if is_grid:\n            self.grids += 1\n\n        inside = parent_active or is_grid\n\n        if inside and tag == \"a\":\n            href = attrs.get(\"href\")\n            assert href is not None\n            self.links.append(href)\n\n        if tag not in self.void:\n            self.stack.append((tag, inside))\n\n    def handle_endtag(self, tag):\n\n        for index in range(\n            len(self.stack) - 1, -1, -1\n        ):\n            if self.stack[index][0] == tag:\n                del self.stack[index:]\n                break\n\n    def handle_startendtag(self, tag, attrs):\n        self.handle_starttag(tag, attrs)\n\n        if tag not in self.void:\n            self.handle_endtag(tag)\n\nresults = []\n\nfor pathname, (id, language) in sorted(\n    expected.items()\n):\n\n    file = html_path(pathname)\n\n    assert file.is_file(), pathname\n\n    parser = RecommendationParser()\n    parser.feed(file.read_text())\n\n    assert parser.language == language\n\n    unique = set(parser.links)\n\n    assert parser.grids > 0, pathname\n    assert 1 <= len(unique) <= 6, pathname\n\n    counts = Counter(parser.links)\n\n    # ExperienceCard currently renders three\n    # destination anchors per recommendation.\n    assert all(\n        count == 3\n        for count in counts.values()\n    ), (pathname, counts)\n\n    for href in parser.links:\n\n        assert href not in draft_paths, (\n            \"Draft recommendation\",\n            pathname,\n            href\n        )\n\n        assert href in expected, (\n            \"Incorrect destination\",\n            pathname,\n            href\n        )\n\n        target_id, target_language = expected[href]\n\n        assert target_id in published\n        assert target_id not in draft\n        assert target_id != id\n        assert target_language == language\n\n        assert html_path(href).is_file(), href\n\n        assert not href.startswith(\"/dev/\")\n\n    results.append({\n        \"experienceId\": id,\n        \"language\": language,\n        \"pathname\": pathname,\n        \"recommendationGrids\": parser.grids,\n        \"anchorChecksPassed\": len(parser.links),\n        \"uniqueDestinations\": sorted(unique)\n    })\n\n    print(\n        f\"PASS {language} {id}: \"\n        f\"{len(unique)} destinations, \"\n        f\"{len(parser.links)} anchors\"\n    )\n\nfor pathname in excluded:\n    assert not html_path(pathname).exists(), (\n        \"Unauthorized or duplicate page\",\n        pathname\n    )\n\nactual_html = {\n    str(file.relative_to(directory))\n    for file in directory.rglob(\"*.html\")\n}\n\nbaseline_html = {\n    str(file.relative_to(workspace / \"dist-baseline\"))\n    for file in (workspace / \"dist-baseline\").rglob(\"*.html\")\n}\n\nexpected_html = baseline_html | {\n    pathname.strip(\"/\") + \"/index.html\"\n    for pathname in expected\n}\n\neditorial = json.loads((workspace / \"src/data/editorial/pages.json\").read_text())\neditorial_count = sum(\n    locale.get(\"publicationApproved\") is True\n    for page in editorial.values() for locale in page[\"localized\"].values()\n) + sum(\n    page.get(\"redirectApproved\") is True and page[\"localized\"].get(\"en\", {}).get(\"publicationApproved\") is True\n    for page in editorial.values()\n)\nassert len(baseline_html) == 20 + editorial_count + int(os.environ[\"CATEGORY_PAGE_COUNT\"])\nassert len(actual_html) == 36 + editorial_count + int(os.environ[\"CATEGORY_PAGE_COUNT\"])\nassert actual_html == expected_html\n\nassert not any(\n    name.startswith(\"dev/\")\n    for name in actual_html\n)\n\nsummary = {\n    \"scenario\": scenario,\n    \"migrationActive\": active,\n    \"publishedExperiences\": len(published),\n    \"draftExperiences\": len(draft),\n    \"productionHtmlPages\": len(actual_html),\n    \"localizedPagesVerified\": len(results),\n    \"excludedLocalizedPathsVerified\": len(excluded),\n    \"draftPathsExcluded\": len(draft_paths),\n    \"recommendationGridsVerified\": sum(\n        item[\"recommendationGrids\"]\n        for item in results\n    ),\n    \"anchorChecksPassed\": sum(\n        item[\"anchorChecksPassed\"]\n        for item in results\n    ),\n    \"draftRecommendationLeaks\": 0,\n    \"incorrectDestinations\": 0,\n    \"missingDestinations\": 0,\n    \"languageMismatches\": 0,\n    \"selfRecommendations\": 0,\n    \"duplicateRecommendationCards\": 0,\n    \"duplicateRoutePages\": 0,\n    \"developmentRoutesGenerated\": 0,\n    \"results\": results\n}\n\n(report / f\"{scenario}-rendering-results.json\").write_text(\n    json.dumps(summary, indent=2) + \"\\n\"\n)\n\nprint(json.dumps({\n    key: value\n    for key, value in summary.items()\n    if key != \"results\"\n}, indent=2))\n\nprint(\"PASS: Mixed-publication rendering\", scenario)\n";

const astroPackage = JSON.parse(
  readFileSync(
    join(root, 'node_modules/astro/package.json'),
    'utf8'
  )
);

const astroEntry =
  typeof astroPackage.bin === 'string'
    ? astroPackage.bin
    : astroPackage.bin.astro;

function run(command, args, workspace, report) {
  const result = spawnSync(command, args, {
    cwd: workspace,
    encoding: 'utf8',
    timeout: 120000,
    maxBuffer: 16 * 1024 * 1024,
    env: {
      ...process.env,
      CATEGORY_PAGE_COUNT: String(publishedCategoryPageCount),
      ROOT: root,
      WORKDIR: workspace,
      REPORT: report,
      ASTRO_TELEMETRY_DISABLED: '1'
    }
  });

  if (result.error) {
    throw result.error;
  }

  assert.equal(
    result.status,
    0,
    (result.stdout ?? '') +
      '\n' +
      (result.stderr ?? '')
  );

  return result.stdout;
}

function build(workspace, report, destination) {
  return run(
    process.execPath,
    [
      join(root, 'node_modules/astro', astroEntry),
      'build',
      '--outDir',
      join(workspace, destination)
    ],
    workspace,
    report
  );
}

test(
  'RelatedExperiences: native mixed-publication routing',
  { timeout: 900000 },
  async t => {
    const workspace = mkdtempSync(
      join(dirname(root), '.vh-related-native-')
    );

    t.after(() => {
      rmSync(workspace, {
        recursive: true,
        force: true
      });
    });

    for (const entry of [
      'src',
      'public',
      'integrations',
      'package.json',
      'package-lock.json',
      'astro.config.mjs',
      'tsconfig.json'
    ]) {
      cpSync(
        join(root, entry),
        join(workspace, entry),
        { recursive: true }
      );
    }

    symlinkSync(
      join(root, 'node_modules'),
      join(workspace, 'node_modules'),
      'dir'
    );

    const report = join(workspace, 'fixture-evidence');

    mkdirSync(report, { recursive: true });

    writeFileSync(
      join(report, 'publication-partitions.json'),
      JSON.stringify(partitions)
    );

    cpSync(
      join(workspace, 'src/data/seo-url-registry.json'),
      join(report, 'original-seo-url-registry.json')
    );

    cpSync(
      join(workspace, 'src/i18n/experience-registry.ts'),
      join(report, 'original-experience-registry.ts')
    );

    writeFileSync(
      join(report, 'configure-fixture.py'),
      configureSource
    );

    writeFileSync(
      join(report, 'validate-rendering.py'),
      validateSource
    );

    build(workspace, report, 'dist-baseline');

    let totalPages = 0;
    let totalExcluded = 0;
    let totalAnchors = 0;

    for (const partition of Object.keys(partitions)) {
      for (const migration of ['inactive', 'active']) {
        const scenario = `${partition}-${migration}`;

        await t.test(
          scenario,
          { timeout: 180000 },
          () => {
            run(
              'python3',
              [
                join(report, 'configure-fixture.py'),
                partition,
                migration
              ],
              workspace,
              report
            );

            build(
              workspace,
              report,
              `dist-${scenario}`
            );

            run(
              'python3',
              [
                join(report, 'validate-rendering.py'),
                partition,
                migration
              ],
              workspace,
              report
            );

            const result = JSON.parse(
              readFileSync(
                join(
                  report,
                  `${scenario}-rendering-results.json`
                ),
                'utf8'
              )
            );

            assert.equal(
              result.localizedPagesVerified, 16
            );

            assert.equal(
              result.excludedLocalizedPathsVerified, 48
            );

            for (const key of [
              'draftRecommendationLeaks',
              'incorrectDestinations',
              'missingDestinations',
              'languageMismatches',
              'selfRecommendations',
              'duplicateRecommendationCards',
              'duplicateRoutePages',
              'developmentRoutesGenerated'
            ]) {
              assert.equal(result[key], 0, key);
            }

            totalPages += result.localizedPagesVerified;
            totalExcluded +=
              result.excludedLocalizedPathsVerified;
            totalAnchors += result.anchorChecksPassed;
          }
        );
      }
    }

    assert.equal(totalPages, 64);
    assert.equal(totalExcluded, 192);
    assert.equal(totalAnchors, 960);
  }
);
