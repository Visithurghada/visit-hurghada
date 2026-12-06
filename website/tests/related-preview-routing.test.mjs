import test from 'node:test';
import assert from 'node:assert/strict';

import {
  mkdtemp,
  cp,
  symlink,
  writeFile,
  readFile,
  rm,
  stat
} from 'node:fs/promises';

import {
  spawn,
  execFile
} from 'node:child_process';

import { promisify } from 'node:util';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const execute = promisify(execFile);

const root = fileURLToPath(
  new URL('../', import.meta.url)
);

const fixtureSource = "import os\nimport sys\nimport json\nfrom pathlib import Path\n\nworkspace = Path(os.environ[\"WORKDIR\"])\nreport = Path(os.environ[\"REPORT\"])\n\npartition_name = sys.argv[1]\nmigration_active = sys.argv[2] == \"active\"\n\npartitions = json.loads(\n    (report / \"publication-partitions.json\").read_text()\n)\n\npartition = partitions[partition_name]\n\npublished = set(partition[\"published\"])\ndraft = set(partition[\"draft\"])\n\nassert len(published) == 8\nassert len(draft) == 8\nassert not published & draft\n\nregistry = json.loads(\n    (report / \"original-seo-url-registry.json\").read_text()\n)\n\nassert published | draft == set(registry[\"experiences\"])\n\nregistry[\"migrationActive\"] = migration_active\n\nfor id, entry in registry[\"experiences\"].items():\n    entry[\"publicationApproved\"] = id in published\n    entry[\"redirectActive\"] = False\n\nregistry_file = (\n    workspace / \"src/data/seo-url-registry.json\"\n)\n\nregistry_file.write_text(\n    json.dumps(registry, indent=2) + \"\\n\"\n)\n\nsource = (\n    report / \"original-experience-registry.ts\"\n).read_text()\n\noriginal = \"\"\"export function isExperiencePublished(\n  experienceId: string\n): boolean {\n\n  return getExperiencePublicationStatus(\n    experienceId\n  ).publishable;\n}\"\"\"\n\nreplacement = \"\"\"// TEST FIXTURE ONLY.\n// Never install this publication override.\nconst fixturePublishedIds = new Set<string>(\n  \"\"\" + json.dumps(sorted(published)) + \"\"\"\n);\n\nexport function isExperiencePublished(\n  experienceId: string\n): boolean {\n  return fixturePublishedIds.has(experienceId);\n}\"\"\"\n\nassert source.count(original) == 1\n\nmodified = source.replace(original, replacement)\n\nassert modified.replace(replacement, original) == source\n\nregistry_source = (\n    workspace / \"src/i18n/experience-registry.ts\"\n)\n\nregistry_source.write_text(modified)\n\nscenario = (\n    partition_name + \"-\" + sys.argv[2]\n)\n\n(report / f\"{scenario}-fixture-registry.ts\").write_text(\n    modified\n)\n\n(report / f\"{scenario}-fixture-seo.json\").write_text(\n    json.dumps(registry, indent=2) + \"\\n\"\n)\n\nprint(\"Scenario:\", scenario)\nprint(\"Published IDs:\", sorted(published))\nprint(\"Draft IDs:\", sorted(draft))\nprint(\"Migration active:\", migration_active)\n\nprint(\"PASS: Only publication decision overridden\")\nprint(\"PASS: Original registry selection functions retained\")\nprint(\"PASS: All fixture redirects disabled\")\n";
const validatorSource = "import os\nimport sys\nimport json\nimport urllib.request\nfrom pathlib import Path\nfrom html.parser import HTMLParser\nfrom collections import Counter\n\nworkspace = Path(os.environ[\"WORKDIR\"])\nreport = Path(os.environ[\"REPORT\"])\n\ncontrol = sys.argv[1]\nport = int(sys.argv[2])\n\npartition = json.loads(\n    (report / \"publication-partitions.json\").read_text()\n)[\"partitionA\"]\n\npublished = set(partition[\"published\"])\ndraft = set(partition[\"draft\"])\n\nregistry = json.loads(\n    (workspace / \"src/data/seo-url-registry.json\").read_text()\n)\n\nexpected = {}\n\nfor id, entry in registry[\"experiences\"].items():\n    for language, localized in entry[\"localized\"].items():\n        slug = localized[\"previousPath\"].strip(\"/\").split(\"/\")[-1]\n\n        pathname = (\n            f\"/dev/experiences/preview/{language}/{slug}/\"\n        )\n\n        assert pathname not in expected\n\n        expected[pathname] = {\n            \"id\": id,\n            \"language\": language,\n            \"published\": id in published\n        }\n\nassert len(expected) == 32\n\nclass PreviewParser(HTMLParser):\n\n    void = {\n        \"area\", \"base\", \"br\", \"col\", \"embed\",\n        \"hr\", \"img\", \"input\", \"link\", \"meta\",\n        \"param\", \"source\", \"track\", \"wbr\"\n    }\n\n    def __init__(self):\n        super().__init__(convert_charrefs=True)\n        self.stack = []\n        self.links = []\n        self.grids = 0\n        self.language = None\n        self.robots = []\n\n    def handle_starttag(self, tag, attrs):\n        attrs = dict(attrs)\n\n        if tag == \"html\":\n            self.language = attrs.get(\"lang\")\n\n        if tag == \"meta\":\n            if attrs.get(\"name\", \"\").lower() == \"robots\":\n                self.robots.append(\n                    attrs.get(\"content\", \"\").lower()\n                )\n\n        parent_active = (\n            self.stack[-1][1]\n            if self.stack else False\n        )\n\n        is_grid = (\n            \"recommendation-grid\"\n            in attrs.get(\"class\", \"\").split()\n        )\n\n        if is_grid:\n            self.grids += 1\n\n        inside = parent_active or is_grid\n\n        if inside and tag == \"a\":\n            self.links.append(attrs.get(\"href\"))\n\n        if tag not in self.void:\n            self.stack.append((tag, inside))\n\n    def handle_endtag(self, tag):\n        for index in range(\n            len(self.stack) - 1, -1, -1\n        ):\n            if self.stack[index][0] == tag:\n                del self.stack[index:]\n                break\n\n    def handle_startendtag(self, tag, attrs):\n        self.handle_starttag(tag, attrs)\n\n        if tag not in self.void:\n            self.handle_endtag(tag)\n\nviolations = []\nresults = []\n\ntransitions = Counter()\nanchor_count = 0\n\ndef violation(kind, pathname, **details):\n    violations.append({\n        \"kind\": kind,\n        \"pathname\": pathname,\n        **details\n    })\n\nfor pathname, source in sorted(expected.items()):\n\n    url = f\"http://127.0.0.1:{port}{pathname}\"\n\n    with urllib.request.urlopen(\n        url, timeout=30\n    ) as response:\n        assert response.status == 200\n        assert response.geturl() == url\n\n        html = response.read().decode(\"utf-8\")\n\n    parser = PreviewParser()\n    parser.feed(html)\n\n    assert parser.language == source[\"language\"], pathname\n\n    directives = {\n        token.strip()\n        for value in parser.robots\n        for token in value.split(\",\")\n    }\n\n    if not {\"noindex\", \"nofollow\"} <= directives:\n        violation(\n            \"missing-preview-indexing-protection\",\n            pathname,\n            robots=parser.robots\n        )\n\n    unique = set(parser.links)\n\n    if parser.grids == 0 or not 1 <= len(unique) <= 6:\n        violation(\n            \"invalid-recommendation-count\",\n            pathname,\n            grids=parser.grids,\n            destinations=len(unique)\n        )\n\n    counts = Counter(parser.links)\n\n    for href, count in counts.items():\n\n        if count != 3:\n            violation(\n                \"invalid-card-anchor-count\",\n                pathname,\n                href=href,\n                count=count\n            )\n\n        if href not in expected:\n            violation(\n                \"preview-destination-escape\",\n                pathname,\n                href=href,\n                sourcePublished=source[\"published\"]\n            )\n            continue\n\n        target = expected[href]\n\n        if target[\"id\"] == source[\"id\"]:\n            violation(\n                \"self-recommendation\",\n                pathname,\n                href=href\n            )\n\n        if target[\"language\"] != source[\"language\"]:\n            violation(\n                \"language-mismatch\",\n                pathname,\n                href=href\n            )\n\n        source_status = (\n            \"published\"\n            if source[\"published\"] else \"draft\"\n        )\n\n        target_status = (\n            \"published\"\n            if target[\"published\"] else \"draft\"\n        )\n\n        transitions[\n            f\"{source_status}-to-{target_status}\"\n        ] += 1\n\n    anchor_count += len(parser.links)\n\n    results.append({\n        \"pathname\": pathname,\n        \"experienceId\": source[\"id\"],\n        \"language\": source[\"language\"],\n        \"published\": source[\"published\"],\n        \"recommendationGrids\": parser.grids,\n        \"anchors\": len(parser.links),\n        \"uniqueDestinations\": sorted(\n            unique, key=lambda value: str(value)\n        ),\n        \"robots\": sorted(directives)\n    })\n\n    print(\n        f\"CHECK {source['language']} \"\n        f\"{source['id']} \"\n        f\"published={source['published']} \"\n        f\"anchors={len(parser.links)}\"\n    )\n\nassert len(results) == 32\n\nassert sum(\n    item[\"published\"] for item in results\n) == 16\n\nassert sum(\n    not item[\"published\"] for item in results\n) == 16\n\nsummary = {\n    \"control\": control,\n    \"previewPagesVerified\": len(results),\n    \"publishedPreviewPages\": 16,\n    \"draftPreviewPages\": 16,\n    \"recommendationAnchorsInspected\": anchor_count,\n    \"publicationTransitions\": dict(transitions),\n    \"violationCount\": len(violations),\n    \"violations\": violations,\n    \"results\": results\n}\n\n(report / f\"{control}-results.json\").write_text(\n    json.dumps(summary, indent=2) + \"\\n\"\n)\n\nprint(json.dumps({\n    key: value\n    for key, value in summary.items()\n    if key not in {\"results\", \"violations\"}\n}, indent=2))\n\nif control in {\"positive\", \"recovery\"}:\n\n    assert not violations, violations[:10]\n\n    for transition in [\n        \"published-to-published\",\n        \"published-to-draft\",\n        \"draft-to-published\",\n        \"draft-to-draft\"\n    ]:\n        assert transitions[transition] > 0, transition\n\n    print(\"PASS: All preview destinations isolated\")\n    print(\"PASS: All publication transitions exercised\")\n    print(\"PASS: All preview pages protected from indexing\")\n\nelse:\n\n    escapes = [\n        item for item in violations\n        if item[\"kind\"] == \"preview-destination-escape\"\n    ]\n\n    assert escapes, (\n        \"Negative control did not reproduce \"\n        \"the expected preview routing defect\"\n    )\n\n    assert any(\n        item[\"sourcePublished\"] is True\n        for item in escapes\n    ), \"Published-preview defect not reproduced\"\n\n    print(\"PASS: Specific preview routing defect reproduced\")\n    print(\"Detected destination escapes:\", len(escapes))\n\n    for item in escapes[:5]:\n        print(json.dumps(item))\n\n";
const partitionsSource = "{\n  \"partitionA\": {\n    \"published\": [\n      \"11464\",\n      \"11636\",\n      \"11714\",\n      \"11809\",\n      \"11851\",\n      \"11882\",\n      \"11917\",\n      \"3072\"\n    ],\n    \"draft\": [\n      \"11535\",\n      \"11683\",\n      \"11728\",\n      \"11821\",\n      \"11857\",\n      \"11911\",\n      \"12718\",\n      \"vh-000001\"\n    ],\n    \"publishedCategories\": {\n      \"attraction\": 1,\n      \"horse-riding\": 1,\n      \"culture\": 2,\n      \"city-tour\": 1,\n      \"water-sports\": 1,\n      \"island\": 1,\n      \"desert-safari\": 1\n    },\n    \"draftCategories\": {\n      \"desert-safari\": 2,\n      \"diving-liveaboard\": 1,\n      \"city-tour\": 1,\n      \"snorkeling\": 1,\n      \"island\": 2,\n      \"wildlife\": 1\n    }\n  },\n  \"partitionB\": {\n    \"published\": [\n      \"11535\",\n      \"11683\",\n      \"11728\",\n      \"11821\",\n      \"11857\",\n      \"11911\",\n      \"12718\",\n      \"vh-000001\"\n    ],\n    \"draft\": [\n      \"11464\",\n      \"11636\",\n      \"11714\",\n      \"11809\",\n      \"11851\",\n      \"11882\",\n      \"11917\",\n      \"3072\"\n    ],\n    \"publishedCategories\": {\n      \"desert-safari\": 2,\n      \"diving-liveaboard\": 1,\n      \"city-tour\": 1,\n      \"snorkeling\": 1,\n      \"island\": 2,\n      \"wildlife\": 1\n    },\n    \"draftCategories\": {\n      \"attraction\": 1,\n      \"horse-riding\": 1,\n      \"culture\": 2,\n      \"city-tour\": 1,\n      \"water-sports\": 1,\n      \"island\": 1,\n      \"desert-safari\": 1\n    }\n  }\n}\n";

async function availablePort() {
  const server = createServer();

  server.listen(0, '127.0.0.1');

  await once(server, 'listening');

  const address = server.address();

  assert(address && typeof address === 'object');

  const port = address.port;

  await new Promise((resolve, reject) => {
    server.close(error => {
      if (error) reject(error);
      else resolve();
    });
  });

  return port;
}

async function stopServer(child) {
  if (!child) return;

  if (
    child.exitCode !== null ||
    child.signalCode !== null
  ) return;

  const closed = once(child, 'close');

  child.kill('SIGTERM');

  const timer = setTimeout(() => {
    if (
      child.exitCode === null &&
      child.signalCode === null
    ) {
      child.kill('SIGKILL');
    }
  }, 5000);

  try {
    await closed;
  } finally {
    clearTimeout(timer);
  }
}

async function waitForServer(child, port, logs) {
  for (let attempt = 0; attempt < 90; attempt++) {
    assert.equal(
      child.exitCode,
      null,
      `Astro exited before readiness:\n${logs()}`
    );

    try {
      const response = await fetch(
        `http://127.0.0.1:${port}/`,
        { signal: AbortSignal.timeout(2000) }
      );

      const body = await response.text();

      if (
        response.status === 200 &&
        body.length > 0
      ) {
        return;
      }
    } catch {
      // Retry while the isolated server initializes.
    }

    await delay(500);
  }

  throw new Error(
    `Astro readiness timeout:\n${logs()}`
  );
}

test(
  'RelatedExperiences preserves mixed-publication preview context',
  { timeout: 240000 },
  async () => {
    const workspace = await mkdtemp(
      join(dirname(root.replace(/\/$/, '')),
        '.vh-preview-regression-')
    );

    const report = join(workspace, '.preview-evidence');

    let child;
    let serverLog = '';
    let spawnError;

    try {
      assert.equal(
        (await stat(root)).dev,
        (await stat(workspace)).dev
      );

      for (const entry of [
        'src',
        'public',
        'integrations',
        'package.json',
        'package-lock.json',
        'astro.config.mjs',
        'tsconfig.json'
      ]) {
        await cp(
          join(root, entry),
          join(workspace, entry),
          { recursive: true }
        );
      }

      await symlink(
        join(root, 'node_modules'),
        join(workspace, 'node_modules'),
        'dir'
      );

      const { mkdir } = await import('node:fs/promises');

      await mkdir(report, { recursive: true });

      await writeFile(
        join(report, 'configure-fixture.py'),
        fixtureSource
      );

      await writeFile(
        join(report, 'validate-preview.py'),
        validatorSource
      );

      await writeFile(
        join(report, 'publication-partitions.json'),
        partitionsSource
      );

      await cp(
        join(workspace, 'src/i18n/experience-registry.ts'),
        join(report, 'original-experience-registry.ts')
      );

      await cp(
        join(workspace, 'src/data/seo-url-registry.json'),
        join(report, 'original-seo-url-registry.json')
      );

      const env = {
        ...process.env,
        ROOT: root,
        WORKDIR: workspace,
        REPORT: report,
        ASTRO_TELEMETRY_DISABLED: '1'
      };

      await execute(
        'python3',
        [
          join(report, 'configure-fixture.py'),
          'partitionA',
          'active'
        ],
        {
          cwd: workspace,
          env,
          timeout: 30000,
          maxBuffer: 8 * 1024 * 1024
        }
      );

      const port = await availablePort();

      child = spawn(
        join(workspace, 'node_modules/.bin/astro'),
        [
          'dev',
          '--ignore-lock',
          '--host', '127.0.0.1',
          '--port', String(port)
        ],
        {
          cwd: workspace,
          env,
          stdio: ['ignore', 'pipe', 'pipe']
        }
      );

      child.on('error', error => {
        spawnError = error;
      });

      for (const stream of [
        child.stdout,
        child.stderr
      ]) {
        stream.on('data', chunk => {
          serverLog += chunk.toString();

          if (serverLog.length > 1000000) {
            serverLog = serverLog.slice(-1000000);
          }
        });
      }

      await waitForServer(child, port, () => {
        if (spawnError) throw spawnError;
        return serverLog;
      });

      const result = await execute(
        'python3',
        [
          join(report, 'validate-preview.py'),
          'positive',
          String(port)
        ],
        {
          cwd: workspace,
          env,
          timeout: 150000,
          maxBuffer: 8 * 1024 * 1024
        }
      );

      const summary = JSON.parse(
        await readFile(
          join(report, 'positive-results.json'),
          'utf8'
        )
      );

      assert.equal(summary.previewPagesVerified, 32);
      assert.equal(summary.publishedPreviewPages, 16);
      assert.equal(summary.draftPreviewPages, 16);
      assert.equal(summary.violationCount, 0);

      assert(
        summary.recommendationAnchorsInspected > 0
      );

      for (const transition of [
        'published-to-published',
        'published-to-draft',
        'draft-to-published',
        'draft-to-draft'
      ]) {
        assert(
          summary.publicationTransitions[transition] > 0,
          `Missing publication transition: ${transition}`
        );
      }

      assert.match(
        result.stdout,
        /PASS: All preview destinations isolated/
      );

      assert.match(
        result.stdout,
        /PASS: All preview pages protected from indexing/
      );

      console.log(
        'PASS: Preview pages:',
        summary.previewPagesVerified
      );

      console.log(
        'PASS: Recommendation anchors:',
        summary.recommendationAnchorsInspected
      );

      console.log(
        'PASS: All four publication transitions'
      );

    } catch (error) {
      console.error(serverLog);

      if (error.stdout) console.error(error.stdout);
      if (error.stderr) console.error(error.stderr);

      throw error;

    } finally {
      try {
        await stopServer(child);
      } finally {
        await rm(workspace, {
          recursive: true,
          force: true
        });
      }
    }
  }
);
