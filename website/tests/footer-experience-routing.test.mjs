import { publishedCategoryPageCount } from './fixtures/published-category-page-count.mjs';
import editorial from '../src/data/editorial/pages.json' with { type: 'json' };

const publishedSupportingPages = publishedCategoryPageCount + Object.values(editorial).reduce((count, record) =>
  count + Object.values(record.localized).filter(locale => locale.publicationApproved === true).length
  + Number(record.redirectApproved === true && record.localized.en?.publicationApproved === true), 0);

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs';

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = fileURLToPath(
  new URL('../', import.meta.url)
);

const fixtureSource = "import os\nimport re\nimport sys\nimport json\nfrom pathlib import Path\n\nroot = Path(os.environ[\"ROOT\"])\nworkdir = Path(os.environ[\"WORKDIR\"])\nreport = Path(os.environ[\"REPORT\"])\n\nscenario = sys.argv[1]\n\npartition_a = [\n    \"11464\", \"11636\", \"11714\", \"11809\",\n    \"11851\", \"11882\", \"11917\", \"3072\"\n]\n\npartition_b = [\n    \"11535\", \"11683\", \"11728\", \"11821\",\n    \"11857\", \"11911\", \"12718\", \"vh-000001\"\n]\n\nconfigurations = {\n    \"A\": ([], False, True),\n    \"B\": (partition_a, False, True),\n    \"C\": (partition_b, False, True),\n    \"D\": (partition_a, True, True),\n    \"E\": (partition_b, True, True),\n    \"F\": ([], False, False)\n}\n\npublished, migration_active, legacy_available = (\n    configurations[scenario]\n)\n\nassert not set(partition_a) & set(partition_b)\n\nregistry_relative = Path(\n    \"src/data/seo-url-registry.json\"\n)\n\nregistry = json.loads(\n    (root / registry_relative).read_text()\n)\n\nassert registry[\"migrationActive\"] is False\n\nassert set(registry[\"experiences\"]) == (\n    set(partition_a) | set(partition_b)\n)\n\nregistry[\"migrationActive\"] = migration_active\n\nfor experience_id, entry in registry[\"experiences\"].items():\n    assert entry[\"publicationApproved\"] is False\n    assert entry[\"redirectActive\"] is False\n\n    entry[\"publicationApproved\"] = (\n        experience_id in published\n    )\n\n    entry[\"redirectActive\"] = False\n\n(workdir / registry_relative).write_text(\n    json.dumps(\n        registry,\n        indent=2,\n        ensure_ascii=False\n    ) + \"\\n\"\n)\n\n# Locate the real publication decision function.\n# Override only that decision inside the fixture.\n\nmatches = []\n\nfor path in (root / \"src\").rglob(\"*.ts\"):\n    source = path.read_text()\n\n    if re.search(\n        r\"export\\s+function\\s+isExperiencePublished\\s*\\(\",\n        source\n    ):\n        matches.append(path)\n\nassert len(matches) == 1, (\n    \"Publication decision function is not unique\",\n    matches\n)\n\noriginal_path = matches[0]\nrelative = original_path.relative_to(root)\n\nsource = original_path.read_text()\n\nif published:\n    source, count = re.subn(\n        r\"export\\s+function\\s+isExperiencePublished\\s*\\(\",\n        \"export function getActualFixturePublicationStatus(\",\n        source\n    )\n\n    assert count == 1\n\n    source += (\n        \"\\n\\n\"\n        \"// Isolated test fixture only.\\n\"\n        \"export function isExperiencePublished(\"\n        \"experienceId: string): boolean {\\n\"\n        \"  return new Set<string>(\"\n        + json.dumps(published)\n        + \").has(experienceId);\\n\"\n        \"}\\n\"\n    )\n\n(workdir / relative).write_text(source)\n\n# Restore the exact candidate adapter before every build.\n# Scenario F simulates unavailable legacy destinations\n# only for the footer consumer.\n\nadapter_relative = Path(\n    \"src/i18n/runtime-footer-experience-destinations.ts\"\n)\n\nadapter = (\n    report / \"original-footer-adapter.ts\"\n).read_text()\n\nif not legacy_available:\n    old = \"createRuntimeDestinationContext()\"\n\n    assert adapter.count(old) == 1\n\n    adapter = adapter.replace(\n        old,\n        \"\"\"{\n      ...createRuntimeDestinationContext(),\n      isLegacyAvailable: () => false\n    }\"\"\",\n        1\n    )\n\n(workdir / adapter_relative).write_text(adapter)\n\nfixture = {\n    \"scenario\": scenario,\n    \"publishedExperienceIds\": published,\n    \"migrationActive\": migration_active,\n    \"legacyAvailable\": legacy_available,\n    \"publicationDecisionOverride\": bool(published),\n    \"footerLegacyAvailabilityOverride\":\n        not legacy_available,\n    \"publicationRegistryFile\": str(relative),\n    \"expectedProductionPages\": 20 + int(os.environ[\"SUPPORTING_PAGE_COUNT\"]) + 2 * len(published),\n    \"fixtureOnly\": True,\n    \"deployable\": False\n}\n\n(report / f\"scenario-{scenario}-configuration.json\").write_text(\n    json.dumps(fixture, indent=2) + \"\\n\"\n)\n\nprint(json.dumps(fixture, indent=2))\n";
const validatorSource = "import os\nimport sys\nimport json\nfrom pathlib import Path\nfrom html.parser import HTMLParser\nfrom collections import Counter\n\nroot = Path(os.environ[\"ROOT\"])\nworkdir = Path(os.environ[\"WORKDIR\"])\nreport = Path(os.environ[\"REPORT\"])\n\nscenario = sys.argv[1]\n\nfixture = json.loads(\n    (\n        report /\n        f\"scenario-{scenario}-configuration.json\"\n    ).read_text()\n)\n\nregistry = json.loads(\n    (\n        root /\n        \"src/data/seo-url-registry.json\"\n    ).read_text()\n)[\"experiences\"]\n\npublished = set(\n    fixture[\"publishedExperienceIds\"]\n)\n\nmigration_active = fixture[\"migrationActive\"]\nlegacy_available = fixture[\"legacyAvailable\"]\n\ndist = workdir / \"dist\"\n\nidentities = [\n    \"3072\",\n    \"11464\",\n    \"11636\",\n    \"11714\",\n    \"12718\"\n]\n\ntitles = {\n    \"3072\": {\n        \"en\": \"Luxor Day Trip\",\n        \"de\": \"Luxor Tagesausflug\"\n    },\n    \"11464\": {\n        \"en\": \"Hurghada City Tour\",\n        \"de\": \"Hurghada Stadtrundfahrt\"\n    },\n    \"11636\": {\n        \"en\": \"Cairo Private Tour\",\n        \"de\": \"Private Kairo Tour\"\n    },\n    \"11714\": {\n        \"en\": \"Orange Island\",\n        \"de\": \"Orange Island\"\n    },\n    \"12718\": {\n        \"en\": \"Private Dolphin Trip\",\n        \"de\": \"Private Delfintour\"\n    }\n}\n\ndef normalize(value):\n    return \" \".join(value.split())\n\nclass Node:\n    def __init__(self, tag, attrs=None):\n        self.tag = tag\n        self.attrs = dict(attrs or [])\n        self.children = []\n\n    def descendants(self, tag=None):\n        result = []\n\n        for child in self.children:\n            if isinstance(child, Node):\n                if tag is None or child.tag == tag:\n                    result.append(child)\n\n                result.extend(child.descendants(tag))\n\n        return result\n\n    def text(self):\n        return normalize(\"\".join(\n            child.text()\n            if isinstance(child, Node)\n            else child\n            for child in self.children\n        ))\n\n    def has_class(self, name):\n        return name in (\n            self.attrs.get(\"class\") or \"\"\n        ).split()\n\nclass Document(HTMLParser):\n    void_tags = {\n        \"area\", \"base\", \"br\", \"col\", \"embed\",\n        \"hr\", \"img\", \"input\", \"link\", \"meta\",\n        \"param\", \"source\", \"track\", \"wbr\"\n    }\n\n    def __init__(self, source):\n        super().__init__(convert_charrefs=True)\n\n        self.root_node = Node(\"document\")\n        self.stack = [self.root_node]\n\n        self.feed(source)\n        self.close()\n\n    def handle_starttag(self, tag, attrs):\n        node = Node(tag, attrs)\n\n        self.stack[-1].children.append(node)\n\n        if tag not in self.void_tags:\n            self.stack.append(node)\n\n    def handle_startendtag(self, tag, attrs):\n        self.stack[-1].children.append(\n            Node(tag, attrs)\n        )\n\n    def handle_endtag(self, tag):\n        for index in range(\n            len(self.stack) - 1, 0, -1\n        ):\n            if self.stack[index].tag == tag:\n                del self.stack[index:]\n                break\n\n    def handle_data(self, data):\n        self.stack[-1].children.append(data)\n\ndef expected_destination(experience_id, language):\n    entry = registry[experience_id]\n\n    if experience_id in published:\n        localized = entry[\"localized\"][language]\n\n        return {\n            \"kind\": (\n                \"seo-target\"\n                if migration_active\n                else \"previous-localized\"\n            ),\n            \"href\": (\n                localized[\"pathname\"]\n                if migration_active\n                else localized[\"previousPath\"]\n            ),\n            \"language\": language,\n            \"notice\": False\n        }\n\n    if legacy_available:\n        assert entry[\"legacyPath\"]\n\n        return {\n            \"kind\": \"wordpress-legacy\",\n            \"href\": entry[\"legacyPath\"],\n            \"language\": \"en\",\n            \"notice\": language == \"de\"\n        }\n\n    return None\n\ndef exists(pathname):\n    return (\n        dist /\n        pathname.lstrip(\"/\") /\n        \"index.html\"\n    ).is_file()\n\n# Independently verify publication route inventory.\n\nfor experience_id, entry in registry.items():\n    for language in [\"en\", \"de\"]:\n        localized = entry[\"localized\"][language]\n\n        previous_expected = (\n            experience_id in published\n            and not migration_active\n        )\n\n        seo_expected = (\n            experience_id in published\n            and migration_active\n        )\n\n        assert exists(\n            localized[\"previousPath\"]\n        ) == previous_expected, (\n            scenario,\n            experience_id,\n            language,\n            \"previous-route-inventory\"\n        )\n\n        assert exists(\n            localized[\"pathname\"]\n        ) == seo_expected, (\n            scenario,\n            experience_id,\n            language,\n            \"seo-route-inventory\"\n        )\n\npages = sorted(dist.rglob(\"*.html\"))\n\nassert len(pages) == fixture[\"expectedProductionPages\"]\n\nassert not (dist / \"dev\").exists()\n\ncounts = Counter()\nobservations = []\n\nfor path in pages:\n    document = Document(\n        path.read_text()\n    ).root_node\n\n    html = document.descendants(\"html\")\n    footers = document.descendants(\"footer\")\n\n    assert len(html) == 1, path\n    assert len(footers) == 1, path\n\n    language = html[0].attrs[\"lang\"]\n    footer = footers[0]\n\n    assert language in {\"en\", \"de\"}\n\n    items = [\n        item\n        for item in footer.descendants(\"li\")\n        if \"data-footer-experience-id\" in item.attrs\n    ]\n\n    assert len(items) == 5, path\n\n    assert [\n        item.attrs[\"data-footer-experience-id\"]\n        for item in items\n    ] == identities, path\n\n    for item in items:\n        experience_id = item.attrs[\n            \"data-footer-experience-id\"\n        ]\n\n        expected = expected_destination(\n            experience_id,\n            language\n        )\n\n        title = titles[experience_id][language]\n\n        anchors = item.descendants(\"a\")\n\n        notices = [\n            node\n            for node in item.descendants(\"small\")\n            if node.has_class(\n                \"footer-experience-language-notice\"\n            )\n        ]\n\n        unavailable = [\n            node\n            for node in item.descendants(\"small\")\n            if node.has_class(\n                \"footer-experience-unavailable-notice\"\n            )\n        ]\n\n        actual_kind = item.attrs[\n            \"data-footer-destination-kind\"\n        ]\n\n        if expected is None:\n            assert actual_kind == \"unavailable\"\n            assert anchors == []\n            assert notices == []\n            assert len(unavailable) == 1\n\n            expected_notice = (\n                \"In Vorbereitung\"\n                if language == \"de\"\n                else \"Coming soon\"\n            )\n\n            assert unavailable[0].text() == expected_notice\n\n            disabled = [\n                node\n                for node in item.descendants(\"span\")\n                if node.attrs.get(\n                    \"aria-disabled\"\n                ) == \"true\"\n            ]\n\n            assert len(disabled) == 1\n\n            assert disabled[0].text().startswith(title)\n\n            assert not any(\n                \"href\" in node.attrs\n                or \"tabindex\" in node.attrs\n                for node in item.descendants()\n            )\n\n            counts[\"unavailableItems\"] += 1\n\n        else:\n            assert actual_kind == expected[\"kind\"]\n\n            assert len(anchors) == 1\n\n            anchor = anchors[0]\n\n            assert anchor.text() == title\n\n            assert (\n                anchor.attrs[\"href\"]\n                == expected[\"href\"]\n            ), (\n                scenario,\n                str(path),\n                experience_id,\n                anchor.attrs[\"href\"],\n                expected[\"href\"]\n            )\n\n            assert (\n                anchor.attrs[\"hreflang\"]\n                == expected[\"language\"]\n            )\n\n            assert exists(expected[\"href\"])\n\n            assert not expected[\"href\"].startswith(\n                \"/dev/\"\n            )\n\n            assert expected[\"href\"] not in {\n                \"/\", \"/en/\", \"/de/\"\n            }\n\n            assert unavailable == []\n\n            if expected[\"notice\"]:\n                assert len(notices) == 1\n\n                assert notices[0].text() == (\n                    \"Detailseite auf Englisch verfügbar\"\n                )\n\n                counts[\"languageNotices\"] += 1\n\n            else:\n                assert notices == []\n\n            counts[\"activeLinks\"] += 1\n            counts[\"hreflangAttributes\"] += 1\n\n        counts[actual_kind] += 1\n        counts[\"editorialItems\"] += 1\n\n        observations.append({\n            \"scenario\": scenario,\n            \"page\": str(path.relative_to(dist)),\n            \"language\": language,\n            \"experienceId\": experience_id,\n            \"destinationKind\": actual_kind,\n            \"expectedDestination\": expected,\n            \"actualHref\": (\n                anchors[0].attrs[\"href\"]\n                if anchors else None\n            ),\n            \"languageNotice\": bool(notices),\n            \"unavailableNotice\": bool(unavailable)\n        })\n\n    # Verify unrelated footer structure and language\n    # switching remain present in every fixture.\n\n    assert len(\n        footer.descendants(\"section\")\n    ) == 4\n\n    navs = [\n        node\n        for node in footer.descendants(\"nav\")\n        if node.has_class(\"footer-languages\")\n    ]\n\n    assert len(navs) == 1\n\n    language_links = navs[0].descendants(\"a\")\n\n    assert len(language_links) == 2\n\n    assert [\n        anchor.text()\n        for anchor in language_links\n    ] == [\"English\", \"Deutsch\"]\n\n    for anchor in language_links:\n        assert exists(anchor.attrs[\"href\"])\n\n    if path.relative_to(dist).as_posix() in {\n        \"en/checkout/index.html\",\n        \"de/checkout/index.html\"\n    }:\n        marked = [\n            anchor\n            for anchor in language_links\n            if anchor.attrs.get(\n                \"data-checkout-language-switch\"\n            ) == \"true\"\n        ]\n\n        assert len(marked) == 1\n\n        opposite = \"de\" if language == \"en\" else \"en\"\n\n        assert marked[0].attrs[\"href\"] == (\n            f\"/{opposite}/checkout/\"\n        )\n\n        counts[\"checkoutTransferMarkers\"] += 1\n\n    counts[\"languageSwitchLinks\"] += 2\n    counts[\"productionPages\"] += 1\n\nassert counts[\"editorialItems\"] == len(pages) * 5\n\nassert (\n    counts[\"activeLinks\"]\n    + counts[\"unavailableItems\"]\n    == counts[\"editorialItems\"]\n)\n\nassert counts[\"checkoutTransferMarkers\"] == 2\n\nif scenario == \"F\":\n    assert counts[\"activeLinks\"] == 0\n    assert counts[\"unavailableItems\"] == len(pages) * 5\n    assert counts[\"languageNotices\"] == 0\nelse:\n    assert counts[\"unavailableItems\"] == 0\n\nsummary = {\n    \"scenario\": scenario,\n    **dict(counts),\n    \"localizedRouteInventoryChecks\": 64,\n    \"allDestinationsValidated\": True,\n    \"developmentPagesExcluded\": True,\n    \"fixtureOnly\": True\n}\n\n(report / f\"scenario-{scenario}-observations.json\").write_text(\n    json.dumps(\n        observations,\n        indent=2,\n        ensure_ascii=False\n    ) + \"\\n\"\n)\n\n(report / f\"scenario-{scenario}-summary.json\").write_text(\n    json.dumps(summary, indent=2) + \"\\n\"\n)\n\nprint(json.dumps(summary, indent=2))\n\nprint(\n    f\"PASS: Scenario {scenario}: \"\n    f\"{len(pages)} pages, \"\n    f\"{counts['editorialItems']} footer items\"\n)\n";

function execute(command, args, cwd, env) {
  try {
    return execFileSync(command, args, {
      cwd,
      env: {
        ...process.env,
        SUPPORTING_PAGE_COUNT: String(publishedSupportingPages),
        ...env,
        ASTRO_TELEMETRY_DISABLED: '1'
      },
      encoding: 'utf8',
      timeout: 120000,
      maxBuffer: 16 * 1024 * 1024
    });
  } catch (error) {
    throw new Error([
      `Command failed: ${command} ${args.join(' ')}`,
      error.stdout ?? '',
      error.stderr ?? '',
      error.message
    ].join('\n'));
  }
}

test(
  'footer routing across publication and availability states',
  { timeout: 600000 },
  async t => {
    const workspace = mkdtempSync(
      join(
        dirname(root.replace(/\/$/, '')),
        '.vh-footer-permanent-test-'
      )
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
      join(workspace, 'node_modules')
    );

    const report = join(workspace, 'fixture-evidence');

    mkdirSync(report);

    const configure = join(report, 'configure.py');
    const validate = join(report, 'validate.py');

    writeFileSync(configure, fixtureSource);
    writeFileSync(validate, validatorSource);

    writeFileSync(
      join(report, 'original-footer-adapter.ts'),
      readFileSync(
        join(
          root,
          'src/i18n/runtime-footer-experience-destinations.ts'
        )
      )
    );

    const env = {
      ROOT: root,
      WORKDIR: workspace,
      REPORT: report
    };

    let pages = 0;
    let items = 0;
    let routeChecks = 0;
    let checkoutMarkers = 0;

    for (const scenario of [
      'A', 'B', 'C', 'D', 'E', 'F'
    ]) {
      await t.test(scenario, () => {
        execute(
          'python3',
          [configure, scenario],
          workspace,
          env
        );

        rmSync(join(workspace, 'dist'), {
          recursive: true,
          force: true
        });

        execute(
          join(workspace, 'node_modules/.bin/astro'),
          ['build'],
          workspace,
          env
        );

        console.log(
          execute(
            'python3',
            [validate, scenario],
            workspace,
            env
          )
        );

        const summary = JSON.parse(
          readFileSync(
            join(
              report,
              `scenario-${scenario}-summary.json`
            ),
            'utf8'
          )
        );

        assert.equal(
          summary.allDestinationsValidated,
          true
        );

        assert.equal(
          summary.developmentPagesExcluded,
          true
        );

        pages += summary.productionPages;
        items += summary.editorialItems;
        routeChecks += summary.localizedRouteInventoryChecks;
        checkoutMarkers += summary.checkoutTransferMarkers;
      });
    }

    assert.equal(pages, 184 + 6 * publishedSupportingPages);
    assert.equal(items, 920 + 30 * publishedSupportingPages);
    assert.equal(routeChecks, 384);
    assert.equal(checkoutMarkers, 12);

    console.log(JSON.stringify({
      productionPages: pages,
      editorialItems: items,
      localizedRouteInventoryChecks: routeChecks,
      checkoutTransferMarkers: checkoutMarkers
    }, null, 2));
  }
);
