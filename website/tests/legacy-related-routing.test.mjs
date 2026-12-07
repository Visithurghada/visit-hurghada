import { publishedCategoryPageCount } from './fixtures/published-category-page-count.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

const fixture = "import os\nimport re\nimport json\nimport shutil\nimport subprocess\nfrom pathlib import Path\nfrom html.parser import HTMLParser\nfrom collections import Counter\n\nroot = Path(os.environ[\"ROOT\"])\nwork = Path(os.environ[\"WORKDIR\"])\nreport = Path(os.environ[\"REPORT\"])\n\n\nfrom urllib.parse import urlparse\n\ntours = json.loads(\n    (root / \"src/data/tours.json\").read_text()\n)\n\nassert len(tours) == 15\n\nobservations = []\n\nfor tour in tours:\n    related = [\n        item for item in tours\n        if item[\"id\"] != tour[\"id\"]\n    ][:4]\n\n    for position, target in enumerate(related, 1):\n        observations.append({\n            \"sourceId\": str(tour[\"id\"]),\n            \"sourcePath\": urlparse(\n                tour[\"originalUrl\"]\n            ).path.rstrip(\"/\") + \"/\",\n            \"position\": position,\n            \"targetId\": str(target[\"id\"]),\n            \"targetTitle\": target[\"title\"],\n            \"targetPath\": urlparse(\n                target[\"originalUrl\"]\n            ).path,\n            \"hasImage\": bool(target.get(\"localImage\"))\n        })\n\nassert len(observations) == 60\n\nregistry_path = work / \"src/data/seo-url-registry.json\"\nregistry_original = registry_path.read_text()\n\npublication_path = work / \"src/i18n/experience-registry.ts\"\npublication_original = publication_path.read_text()\n\nadapter_path = work / \"src/i18n/runtime-experience-destinations.ts\"\nadapter_original = adapter_path.read_text()\n\nall_ids = set(json.loads(registry_original)[\"experiences\"])\n\npartition_a = {\n    \"11464\", \"11636\", \"11714\", \"11809\",\n    \"11851\", \"11882\", \"11917\", \"3072\"\n}\n\npartition_b = all_ids - partition_a\n\nassert len(all_ids) == 16\nassert len(partition_a) == len(partition_b) == 8\n\nscenarios = [\n    (\"A\", set(), False, True),\n    (\"B\", partition_a, False, True),\n    (\"C\", partition_b, False, True),\n    (\"D\", partition_a, True, True),\n    (\"E\", partition_b, True, True),\n    (\"F\", set(), False, False)\n]\n\nclass Parser(HTMLParser):\n    def __init__(self):\n        super().__init__()\n        self.cards = []\n        self.current = None\n        self.depth = 0\n\n    def handle_starttag(self, tag, attrs):\n        attrs = dict(attrs)\n\n        if \"data-related-experience-id\" in attrs:\n            assert self.current is None\n            self.current = {\n                \"tag\": tag,\n                \"attrs\": attrs,\n                \"text\": \"\",\n                \"nestedLinks\": 0\n            }\n            self.cards.append(self.current)\n            self.depth = 1\n            return\n\n        if self.current is not None:\n            if tag == \"a\":\n                self.current[\"nestedLinks\"] += 1\n\n            if tag not in {\n                \"area\", \"base\", \"br\", \"col\", \"embed\",\n                \"hr\", \"img\", \"input\", \"link\", \"meta\",\n                \"param\", \"source\", \"track\", \"wbr\"\n            }:\n                self.depth += 1\n\n    def handle_endtag(self, tag):\n        if self.current is not None:\n            self.depth -= 1\n            if self.depth == 0:\n                self.current = None\n\n    def handle_data(self, data):\n        if self.current is not None:\n            self.current[\"text\"] += data\n\ntotals = Counter()\nsummaries = []\n\nfor name, published, migration, legacy in scenarios:\n    print(\"========== SCENARIO\", name, \"==========\", flush=True)\n\n    registry = json.loads(registry_original)\n    registry[\"migrationActive\"] = migration\n\n    for identity, entry in registry[\"experiences\"].items():\n        entry[\"publicationApproved\"] = identity in published\n        entry[\"redirectActive\"] = False\n\n    registry_path.write_text(json.dumps(registry, indent=2))\n\n    publication_path.write_text(publication_original)\n    adapter_path.write_text(adapter_original)\n\n    if published:\n        pattern = r\"export function isExperiencePublished\\s*\\(\"\n\n        modified, count = re.subn(\n            pattern,\n            \"function getActualFixturePublicationStatus(\",\n            publication_original\n        )\n\n        assert count == 1\n\n        modified += (\n            \"\\nexport function isExperiencePublished\"\n            \"(id: string): boolean {\\n\"\n            \"  return new Set(\"\n            + json.dumps(sorted(published))\n            + \").has(id);\\n}\\n\"\n        )\n\n        publication_path.write_text(modified)\n\n    if not legacy:\n        page = work / \"src/pages/trip/[slug].astro\"\n        original_page = page.read_text()\n\n        old = \"getExperienceDestination\"\n        assert original_page.count(old) == 2\n\n        modified = original_page.replace(\n            old, \"getExperienceDestination as getActualDestination\", 1\n        )\n\n        marker = \"const relatedExperiences = tours\"\n\n        assert modified.count(marker) == 1\n\n        modified = modified.replace(\n            marker,\n            \"\"\"function getExperienceDestination(\n  id: string,\n  language: 'en',\n  policy: 'same-language'\n) {\n  const destination = getActualDestination(id, language, policy);\n  return destination?.kind === 'wordpress-legacy'\n    ? null\n    : destination;\n}\n\n\"\"\" + marker,\n            1\n        )\n\n        page.write_text(modified)\n\n    dist = work / \"dist\"\n\n    if dist.exists():\n        shutil.rmtree(dist)\n\n    with (report / f\"scenario-{name}-build.log\").open(\"w\") as log:\n        subprocess.run(\n            [str(work / \"node_modules/.bin/astro\"), \"build\"],\n            cwd=work,\n            stdout=log,\n            stderr=subprocess.STDOUT,\n            check=True,\n            env={**os.environ, \"ASTRO_TELEMETRY_DISABLED\": \"1\"}\n        )\n\n    pages = list(dist.rglob(\"*.html\"))\n\n    editorial = json.loads((work / \"src/data/editorial/pages.json\").read_text())\n    editorial_count = sum(\n        locale.get(\"publicationApproved\") is True\n        for page in editorial.values() for locale in page[\"localized\"].values()\n    ) + sum(\n        page.get(\"redirectApproved\") is True and page[\"localized\"].get(\"en\", {}).get(\"publicationApproved\") is True\n        for page in editorial.values()\n    )\n    assert len(pages) == 20 + editorial_count + int(os.environ[\"CATEGORY_PAGE_COUNT\"]) + 2 * len(published)\n    assert not (dist / \"dev\").exists()\n\n    counts = Counter()\n    rendered = []\n\n    for identity, entry in registry[\"experiences\"].items():\n        for localized in entry[\"localized\"].values():\n            for key in [\"previousPath\", \"pathname\"]:\n                path = localized[key]\n                exists = (\n                    dist / path.strip(\"/\") / \"index.html\"\n                ).is_file()\n\n                expected_exists = (\n                    identity in published\n                    and (\n                        key == \"pathname\"\n                        if migration\n                        else key == \"previousPath\"\n                    )\n                )\n\n                assert exists == expected_exists, (name, path)\n                counts[\"localizedRouteChecks\"] += 1\n\n    sources = sorted({x[\"sourcePath\"] for x in observations})\n\n    for source in sources:\n        parser = Parser()\n        parser.feed(\n            (dist / source.strip(\"/\") / \"index.html\").read_text()\n        )\n\n        expected = [\n            x for x in observations if x[\"sourcePath\"] == source\n        ]\n\n        assert len(parser.cards) == len(expected) == 4\n\n        for card, item in zip(parser.cards, expected):\n            attrs = card[\"attrs\"]\n            identity = item[\"targetId\"]\n            entry = registry[\"experiences\"][identity]\n\n            assert attrs[\"data-related-experience-id\"] == identity\n            assert card[\"nestedLinks\"] == 0\n            assert item[\"targetTitle\"] in card[\"text\"]\n\n            if identity in published:\n                key = \"pathname\" if migration else \"previousPath\"\n                kind = \"seo-target\" if migration else \"previous-localized\"\n                href = entry[\"localized\"][\"en\"][key]\n            elif legacy:\n                kind = \"wordpress-legacy\"\n                href = entry[\"legacyPath\"]\n            else:\n                kind = \"unavailable\"\n                href = None\n\n            assert attrs[\"data-related-destination-kind\"] == kind\n\n            if href is not None:\n                assert card[\"tag\"] == \"a\"\n                assert attrs[\"href\"] == href\n                assert attrs[\"hreflang\"] == \"en\"\n                assert \"aria-disabled\" not in attrs\n                assert \"Coming soon\" not in card[\"text\"]\n\n                assert (\n                    dist / href.strip(\"/\") / \"index.html\"\n                ).is_file()\n\n                counts[\"activeLinks\"] += 1\n                counts[\"hreflangAttributes\"] += 1\n\n            else:\n                assert card[\"tag\"] == \"div\"\n                assert \"href\" not in attrs\n                assert \"hreflang\" not in attrs\n                assert \"tabindex\" not in attrs\n                assert attrs[\"aria-disabled\"] == \"true\"\n                assert \"Coming soon\" in card[\"text\"]\n\n                counts[\"unavailableCards\"] += 1\n\n            counts[kind] += 1\n            counts[\"relatedCards\"] += 1\n\n            rendered.append({\n                **item,\n                \"scenario\": name,\n                \"destinationKind\": kind,\n                \"destinationPath\": href\n            })\n\n        counts[\"legacyPages\"] += 1\n\n    assert counts[\"relatedCards\"] == 60\n    assert counts[\"legacyPages\"] == 15\n    assert counts[\"localizedRouteChecks\"] == 64\n\n    counts[\"productionPages\"] = len(pages)\n\n    summary = {\"scenario\": name, **dict(counts)}\n    summaries.append(summary)\n    totals.update(counts)\n\n    (report / f\"scenario-{name}-observations.json\").write_text(\n        json.dumps(rendered, indent=2) + \"\\n\"\n    )\n\n    (report / f\"scenario-{name}-summary.json\").write_text(\n        json.dumps(summary, indent=2) + \"\\n\"\n    )\n\n    print(json.dumps(summary, indent=2), flush=True)\n    print(\"PASS: Scenario\", name, flush=True)\n\nexpected_totals = {\n    \"productionPages\": 184 + 6 * (editorial_count + int(os.environ[\"CATEGORY_PAGE_COUNT\"])),\n    \"legacyPages\": 90,\n    \"relatedCards\": 360,\n    \"activeLinks\": 300,\n    \"hreflangAttributes\": 300,\n    \"wordpress-legacy\": 180,\n    \"previous-localized\": 60,\n    \"seo-target\": 60,\n    \"unavailableCards\": 60,\n    \"localizedRouteChecks\": 384\n}\n\nfor key, value in expected_totals.items():\n    assert totals[key] == value, (key, totals[key], value)\n\nresult = {\n    \"mixedPublicationRenderingPassed\": True,\n    \"scenariosPassed\": 6,\n    \"totals\": dict(totals),\n    \"scenarios\": summaries,\n    \"fixtureOnlyPublicationOverrides\": True,\n    \"fixtureOnlyUnavailableDestinationSimulation\": True\n}\n\n(report / \"mixed-rendering-summary.json\").write_text(\n    json.dumps(result, indent=2) + \"\\n\"\n)\n\nprint(json.dumps(result, indent=2))\nprint(\"PASS: All six rendering configurations\")\n";

test(
  'legacy related experiences preserve publication-aware routing',
  { timeout: 180000 },
  async () => {
    const work = await fs.mkdtemp(
      path.join(path.dirname(root), '.vh-legacy-test-')
    );

    const report = path.join(work, 'test-results');

    try {
      await fs.mkdir(report);

      for (const name of [
        'src',
        'public',
        'integrations',
        'package.json',
        'package-lock.json',
        'astro.config.mjs',
        'tsconfig.json'
      ]) {
        await fs.cp(
          path.join(root, name),
          path.join(work, name),
          { recursive: true }
        );
      }

      await fs.symlink(
        path.join(root, 'node_modules'),
        path.join(work, 'node_modules'),
        'dir'
      );

      const script = path.join(work, 'validate.py');

      await fs.writeFile(script, fixture);

      const result = spawnSync(
        'python3',
        [script],
        {
          cwd: work,
          encoding: 'utf8',
          timeout: 150000,
          maxBuffer: 16 * 1024 * 1024,
          env: {
            ...process.env,
            CATEGORY_PAGE_COUNT: String(publishedCategoryPageCount),
            ROOT: root,
            WORKDIR: work,
            REPORT: report,
            ASTRO_TELEMETRY_DISABLED: '1'
          }
        }
      );

      assert.equal(
        result.error,
        undefined,
        String(result.error)
      );

      assert.equal(
        result.status,
        0,
        [
          'Legacy related routing regression failed.',
          result.stdout,
          result.stderr
        ].join('\n')
      );

      const summary = JSON.parse(
        await fs.readFile(
          path.join(report, 'mixed-rendering-summary.json'),
          'utf8'
        )
      );

      assert.equal(summary.scenariosPassed, 6);
      assert.equal(summary.mixedPublicationRenderingPassed, true);
      assert.equal(summary.totals.relatedCards, 360);
      assert.equal(summary.totals.activeLinks, 300);
      assert.equal(summary.totals.unavailableCards, 60);
      assert.equal(summary.totals.localizedRouteChecks, 384);

      console.log(
        'PASS: Six legacy routing configurations, ' +
        '360 cards and 384 localized route checks'
      );

    } finally {
      await fs.rm(work, {
        recursive: true,
        force: true
      });
    }
  }
);
