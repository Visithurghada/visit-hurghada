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

import {
  dirname,
  join
} from 'node:path';

import {
  fileURLToPath
} from 'node:url';

import {
  execFileSync
} from 'node:child_process';

const root = fileURLToPath(
  new URL('../', import.meta.url)
);

const inventory = [{"position":1,"experienceId":"11714","previousKeyword":"orange island","titles":{"en":"Orange Bay Island","de":"Orange Bay Insel"},"legacyPath":"/trip/sail-to-stunning-orange-island-a-luxury-snorkeling-tour/","image":"/images/tours/11714.webp","duration":"8","importedDuration":"8","importedDurationUnit":"hours","destinationType":"internal-experience","partnerUrl":null},{"position":2,"experienceId":"11728","previousKeyword":"paradise island","titles":{"en":"Paradise Island","de":"Paradise Island"},"legacyPath":"/trip/dive-into-the-stunning-underwater-world-of-paradise-island/","image":"/images/tours/11728.webp","duration":"8","importedDuration":"8","importedDurationUnit":"hours","destinationType":"internal-experience","partnerUrl":null},{"position":3,"experienceId":"11821","previousKeyword":"mega safari","titles":{"en":"Mega Safari","de":"Mega Safari"},"legacyPath":"/trip/experience-the-magic-of-the-ultimate-mega-safari/","image":"","duration":"7","importedDuration":"7","importedDurationUnit":"hours","destinationType":"internal-experience","partnerUrl":null},{"position":4,"experienceId":"3072","previousKeyword":"luxor","titles":{"en":"Luxor Day Trip","de":"Luxor Tagesausflug"},"legacyPath":"/trip/luxor-day-trip/","image":"/images/tours/3072.webp","duration":null,"importedDuration":"24","importedDurationUnit":"days","destinationType":"internal-experience","partnerUrl":null},{"position":5,"experienceId":"11636","previousKeyword":"cairo private","titles":{"en":"Private Cairo Tour","de":"Private Kairo Tour"},"legacyPath":"/trip/cairo-private-tour-luxury-sightseeing-with-the-pyramids-sphinx-more/","image":"/images/tours/11636.webp","duration":"17","importedDuration":"17","importedDurationUnit":"hours","destinationType":"internal-experience","partnerUrl":null},{"position":6,"experienceId":"11911","previousKeyword":"liveaboard","titles":{"en":"Red Sea Diving Liveaboard","de":"Tauchsafari im Roten Meer"},"legacyPath":"/trip/red-sea-adventure-cruise/","image":"","duration":null,"importedDuration":"192","importedDurationUnit":"days","destinationType":"editorial-partner","partnerUrl":"https://seapiratesegypt.com/"},{"position":7,"experienceId":"11683","previousKeyword":"abu dabbab","titles":{"en":"Abu Dabbab Snorkelling","de":"Abu Dabbab Schnorcheln"},"legacyPath":"/trip/exclusive-snorkeling-adventure-discover-hidden-marine-life-vibrant-reefs/","image":"/images/tours/11683.webp","duration":"13","importedDuration":"13","importedDurationUnit":"hours","destinationType":"internal-experience","partnerUrl":null},{"position":8,"experienceId":"11882","previousKeyword":"beautiful horses","titles":{"en":"Horse Riding & Swimming","de":"Reiten & Schwimmen"},"legacyPath":"/trip/a-one-of-a-kind-adventure-ride-swim-with-beautiful-horses/","image":"","duration":"4","importedDuration":"4","importedDurationUnit":"hours","destinationType":"internal-experience","partnerUrl":null},{"position":9,"experienceId":"11464","previousKeyword":"explore hurghada","titles":{"en":"Hurghada City Tour","de":"Hurghada Stadtrundfahrt"},"legacyPath":"/trip/explore-hurghada-unforgettable-city-tour-with-stunning-sights-local-secrets/","image":"/images/tours/11464.webp","duration":"5","importedDuration":"5","importedDurationUnit":"hours","destinationType":"internal-experience","partnerUrl":null},{"position":10,"experienceId":"12718","previousKeyword":"private dolphin","titles":{"en":"Private Dolphin Speedboat","de":"Private Delfin Speedboot-Tour"},"legacyPath":"/trip/private-dolphin-trip-with-speed-boat/","image":"/images/tours/12718.jpeg","duration":null,"importedDuration":"24","importedDurationUnit":"days","destinationType":"internal-experience","partnerUrl":null},{"position":11,"experienceId":"11535","previousKeyword":"discover el gouna","titles":{"en":"El Gouna Tour","de":"El Gouna Tour"},"legacyPath":"/trip/discover-el-gouna-authentic-tour-of-hidden-gems-and-life/","image":"/images/tours/11535.webp","duration":"5","importedDuration":"5","importedDurationUnit":"hours","destinationType":"internal-experience","partnerUrl":null},{"position":12,"experienceId":"11809","previousKeyword":"parasailing","titles":{"en":"Parasailing & Water Sports","de":"Parasailing & Wassersport"},"legacyPath":"/trip/soar-high-dive-deep-the-best-parasailing-water-games/","image":"","duration":"1","importedDuration":"1","importedDurationUnit":"hours","destinationType":"internal-experience","partnerUrl":null}];

const configureFixture = "import os\nimport re\nimport json\nimport sys\nfrom pathlib import Path\n\nroot = Path(os.environ[\"ROOT\"])\nworkdir = Path(os.environ[\"WORKDIR\"])\nreport = Path(os.environ[\"REPORT\"])\n\nscenario = sys.argv[1]\n\nregistry_path = Path(\"src/data/seo-url-registry.json\")\n\nregistry = json.loads(\n    (root / registry_path).read_text()\n)\n\nall_ids = set(registry[\"experiences\"])\n\npartition_a = {\n    \"11464\", \"11636\", \"11714\", \"11809\",\n    \"11851\", \"11882\", \"11917\", \"3072\"\n}\n\npartition_b = all_ids - partition_a\n\nassert len(all_ids) == 16\nassert len(partition_a) == 8\nassert len(partition_b) == 8\n\nscenarios = {\n    \"A\": (partition_a, False, True),\n    \"B\": (partition_a, True, True),\n    \"C\": (partition_b, False, True),\n    \"D\": (partition_b, True, True),\n    \"E\": (set(), False, False),\n    \"F\": (all_ids, True, False)\n}\n\npublished, migration_active, legacy_available = scenarios[scenario]\n\nregistry[\"migrationActive\"] = migration_active\n\nfor experience_id, entry in registry[\"experiences\"].items():\n    entry[\"publicationApproved\"] = experience_id in published\n    entry[\"redirectActive\"] = False\n\n(workdir / registry_path).write_text(\n    json.dumps(registry, indent=2, ensure_ascii=False) + \"\\n\"\n)\n\n# Locate the actual publication decision implementation.\n# Override only that decision inside the isolated fixture.\npattern = re.compile(\n    r\"export\\s+function\\s+isExperiencePublished\\s*\\(\"\n)\n\nmatches = []\n\nfor file in (root / \"src\").rglob(\"*.ts\"):\n    source = file.read_text()\n\n    if pattern.search(source):\n        matches.append(file)\n\nassert len(matches) == 1, matches\n\npublication_file = matches[0]\nrelative = publication_file.relative_to(root)\n\nsource = publication_file.read_text()\n\nassert len(pattern.findall(source)) == 1\n\nsource = pattern.sub(\n    \"function getActualExperiencePublicationDecision(\",\n    source,\n    count=1\n)\n\nsource += \"\"\"\n\n// Isolated test fixture only. Never install this override.\nexport function isExperiencePublished(experienceId: string): boolean {\n  return new Set<string>(%s).has(experienceId);\n}\n\"\"\" % json.dumps(sorted(published))\n\n(workdir / relative).write_text(source)\n\n# Simulate unavailable legacy destinations through the\n# runtime availability decision, not by deleting legacy routes.\nruntime_relative = Path(\n    \"src/i18n/runtime-language-routing.ts\"\n)\n\nruntime_source = (\n    root / runtime_relative\n).read_text()\n\nif not legacy_available:\n    availability_pattern = re.compile(\n        r\"export\\s+function\\s+isAvailableLegacyPath\\s*\\(\"\n    )\n\n    assert len(\n        availability_pattern.findall(runtime_source)\n    ) == 1\n\n    runtime_source = availability_pattern.sub(\n        \"function getActualLegacyAvailability(\",\n        runtime_source,\n        count=1\n    )\n\n    runtime_source += \"\"\"\n\n// Isolated availability fixture only.\nexport function isAvailableLegacyPath(pathname: string): boolean {\n  return false;\n}\n\"\"\"\n\n(workdir / runtime_relative).write_text(runtime_source)\n\nfixture = {\n    \"scenario\": scenario,\n    \"publishedIds\": sorted(published),\n    \"draftIds\": sorted(all_ids - published),\n    \"migrationActive\": migration_active,\n    \"legacyAvailable\": legacy_available,\n    \"publicationOverrideFile\": relative.as_posix(),\n    \"legacyAvailabilityOverrideApplied\": not legacy_available,\n    \"expectedProductionPages\": 20 + int(os.environ[\"SUPPORTING_PAGE_COUNT\"]) + len(published) * 2,\n    \"fixtureOnly\": True\n}\n\n(report / f\"fixture-{scenario}.json\").write_text(\n    json.dumps(fixture, indent=2) + \"\\n\"\n)\n\nprint(json.dumps(fixture, indent=2))\n\nprint(\"PASS: Isolated fixture configured\")\n";
const validateFixture = "import os\nimport json\nimport sys\nfrom pathlib import Path\nfrom html.parser import HTMLParser\n\nworkdir = Path(os.environ[\"WORKDIR\"])\nreport = Path(os.environ[\"REPORT\"])\npolicy = Path(os.environ[\"POLICY\"])\n\nscenario = sys.argv[1]\n\nfixture = json.loads(\n    (report / f\"fixture-{scenario}.json\").read_text()\n)\n\ninventory = json.loads(\n    (policy / \"featured-experience-inventory.json\").read_text()\n)\n\nregistry = json.loads(\n    (workdir / \"src/data/seo-url-registry.json\").read_text()\n)\n\npublished = set(fixture[\"publishedIds\"])\nmigration_active = fixture[\"migrationActive\"]\nlegacy_available = fixture[\"legacyAvailable\"]\n\ndist = workdir / \"dist\"\n\nclass FeaturedParser(HTMLParser):\n    def __init__(self):\n        super().__init__(convert_charrefs=True)\n        self.cards = []\n        self.card = None\n        self.capture = None\n\n    def handle_starttag(self, tag, attrs):\n        attrs = dict(attrs)\n        classes = attrs.get(\"class\", \"\").split()\n\n        if (\n            tag == \"article\"\n            and \"data-featured-experience-id\" in attrs\n        ):\n            assert self.card is None\n\n            self.card = {\n                \"attributes\": attrs,\n                \"links\": [],\n                \"notices\": [],\n                \"pending\": [],\n                \"titles\": [],\n                \"images\": [],\n                \"buttons\": [],\n                \"placeholders\": 0\n            }\n\n            return\n\n        if self.card is None:\n            return\n\n        if tag == \"a\":\n            self.card[\"links\"].append(attrs)\n\n        if tag == \"button\":\n            self.card[\"buttons\"].append(attrs)\n\n        if tag == \"img\":\n            self.card[\"images\"].append(attrs)\n\n        if \"photo-placeholder\" in classes:\n            self.card[\"placeholders\"] += 1\n\n        if \"experience-language-notice\" in classes:\n            self.card[\"notices\"].append({\n                \"attributes\": attrs,\n                \"text\": \"\"\n            })\n            self.capture = (\"notices\", tag)\n\n        elif \"experience-pending\" in classes:\n            self.card[\"pending\"].append({\n                \"attributes\": attrs,\n                \"text\": \"\"\n            })\n            self.capture = (\"pending\", tag)\n\n        elif tag == \"h3\":\n            self.card[\"titles\"].append({\"text\": \"\"})\n            self.capture = (\"titles\", tag)\n\n    def handle_startendtag(self, tag, attrs):\n        self.handle_starttag(tag, attrs)\n\n    def handle_data(self, data):\n        if self.card is not None and self.capture:\n            key, _ = self.capture\n            self.card[key][-1][\"text\"] += data\n\n    def handle_endtag(self, tag):\n        if self.capture and self.capture[1] == tag:\n            self.capture = None\n\n        if tag == \"article\" and self.card is not None:\n            self.cards.append(self.card)\n            self.card = None\n            self.capture = None\n\ndef parse(filename):\n    parser = FeaturedParser()\n    parser.feed(filename.read_text())\n    assert parser.card is None\n    return parser.cards\n\ndef normalize_text(value):\n    return \" \".join(value.split())\n\ndef expected_destination(item, language):\n    experience_id = item[\"experienceId\"]\n\n    if experience_id == \"11911\":\n        return (\n            \"editorial-partner\",\n            \"https://seapiratesegypt.com/\",\n            None,\n            False\n        )\n\n    if experience_id in published:\n        localized = registry[\"experiences\"][\n            experience_id\n        ][\"localized\"][language]\n\n        if migration_active:\n            return (\n                \"seo-target\",\n                localized[\"pathname\"],\n                language,\n                False\n            )\n\n        return (\n            \"previous-localized\",\n            localized[\"previousPath\"],\n            language,\n            False\n        )\n\n    if legacy_available:\n        return (\n            \"wordpress-legacy\",\n            item[\"legacyPath\"],\n            \"en\",\n            language == \"de\"\n        )\n\n    return (\"unavailable\", None, None, False)\n\nobservations = []\n\nfor pathname, filename, language in [\n    (\"/\", \"index.html\", \"en\"),\n    (\"/en/\", \"en/index.html\", \"en\"),\n    (\"/de/\", \"de/index.html\", \"de\")\n]:\n    cards = parse(dist / filename)\n\n    assert len(cards) == 12, (\n        scenario, pathname, len(cards)\n    )\n\n    for item, card in zip(inventory, cards):\n        experience_id = item[\"experienceId\"]\n\n        kind, href, hreflang, notice = (\n            expected_destination(item, language)\n        )\n\n        label = (scenario, pathname, experience_id)\n\n        assert (\n            card[\"attributes\"][\"data-featured-experience-id\"]\n            == experience_id\n        ), label\n\n        assert (\n            card[\"attributes\"][\"data-featured-destination-kind\"]\n            == kind\n        ), label\n\n        assert len(card[\"titles\"]) == 1, label\n\n        assert normalize_text(\n            card[\"titles\"][0][\"text\"]\n        ) == item[\"titles\"][language], label\n\n        if item[\"image\"]:\n            assert len(card[\"images\"]) == 1, label\n            assert card[\"placeholders\"] == 0, label\n\n            assert (\n                card[\"images\"][0][\"alt\"]\n                == item[\"titles\"][language]\n            ), label\n\n        else:\n            assert len(card[\"images\"]) == 0, label\n            assert card[\"placeholders\"] == 1, label\n\n        assert len(card[\"buttons\"]) == 0, label\n\n        if href is None:\n            assert card[\"links\"] == [], label\n            assert len(card[\"pending\"]) == 1, label\n\n            pending = card[\"pending\"][0]\n\n            assert (\n                pending[\"attributes\"][\"aria-disabled\"]\n                == \"true\"\n            ), label\n\n            expected_text = (\n                \"In Vorbereitung\"\n                if language == \"de\"\n                else \"Coming soon\"\n            )\n\n            assert normalize_text(\n                pending[\"text\"]\n            ) == expected_text, label\n\n        else:\n            assert len(card[\"links\"]) == 1, label\n            assert card[\"pending\"] == [], label\n\n            link = card[\"links\"][0]\n\n            assert link[\"href\"] == href, label\n            assert link.get(\"hreflang\") == hreflang, label\n\n            if kind != \"editorial-partner\":\n                assert href.startswith(\"/\"), label\n                assert not href.startswith(\"/dev/\"), label\n                assert href not in {\"/\", \"/en/\", \"/de/\"}, label\n\n                destination = (\n                    dist / href.strip(\"/\") / \"index.html\"\n                )\n\n                assert destination.is_file(), (\n                    label, \"missing destination\", href\n                )\n\n        assert len(card[\"notices\"]) == int(notice), label\n\n        if notice:\n            assert normalize_text(\n                card[\"notices\"][0][\"text\"]\n            ) == \"Detailseite auf Englisch verf\u00fcgbar\", label\n\n        observations.append({\n            \"scenario\": scenario,\n            \"homepage\": pathname,\n            \"experienceId\": experience_id,\n            \"destinationKind\": kind,\n            \"href\": href,\n            \"hreflang\": hreflang,\n            \"languageNotice\": notice,\n            \"pending\": href is None,\n            \"passed\": True\n        })\n\n        print(\n            \"PASS\",\n            scenario,\n            pathname,\n            experience_id,\n            kind,\n            f\"notice={notice}\"\n        )\n\nassert len(observations) == 36\n\n# Validate the complete generated route inventory.\npages = {\n    file.relative_to(dist).as_posix()\n    for file in dist.rglob(\"*.html\")\n}\n\nassert len(pages) == fixture[\"expectedProductionPages\"], (\n    scenario,\n    len(pages),\n    fixture[\"expectedProductionPages\"]\n)\n\nlocalized_generated = 0\nlocalized_excluded = 0\n\nfor experience_id, entry in registry[\"experiences\"].items():\n    for language, localized in entry[\"localized\"].items():\n        for key in [\"previousPath\", \"pathname\"]:\n            filename = (\n                localized[key].strip(\"/\") + \"/index.html\"\n            )\n\n            should_exist = (\n                experience_id in published\n                and (\n                    (key == \"pathname\" and migration_active)\n                    or (\n                        key == \"previousPath\"\n                        and not migration_active\n                    )\n                )\n            )\n\n            assert (filename in pages) == should_exist, (\n                scenario, filename, should_exist\n            )\n\n            if should_exist:\n                localized_generated += 1\n            else:\n                localized_excluded += 1\n\nassert localized_generated == len(published) * 2\nassert localized_generated + localized_excluded == 64\n\nassert not any(\n    filename.startswith(\"dev/\")\n    for filename in pages\n)\n\nfor entry in registry[\"experiences\"].values():\n    legacy = entry[\"legacyPath\"]\n\n    if legacy:\n        assert (\n            legacy.strip(\"/\") + \"/index.html\"\n        ) in pages\n\nassert sum(\n    row[\"destinationKind\"] == \"editorial-partner\"\n    for row in observations\n) == 3\n\n(report / f\"observations-{scenario}.json\").write_text(\n    json.dumps(\n        observations,\n        indent=2,\n        ensure_ascii=False\n    ) + \"\\n\"\n)\n\nsummary = {\n    \"scenario\": scenario,\n    \"featuredCardsValidated\": len(observations),\n    \"productionPages\": len(pages),\n    \"localizedRoutesGenerated\": localized_generated,\n    \"localizedRoutesExcluded\": localized_excluded,\n    \"developmentPagesGenerated\": 0,\n    \"legacyRoutesPreserved\": 15,\n    \"passed\": True\n}\n\n(report / f\"summary-{scenario}.json\").write_text(\n    json.dumps(summary, indent=2) + \"\\n\"\n)\n\nprint(json.dumps(summary, indent=2))\n";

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
    throw new Error(
      [
        `Command failed: ${command} ${args.join(' ')}`,
        error.stdout ?? '',
        error.stderr ?? '',
        error.message
      ].join('\n'),
      { cause: error }
    );
  }
}

test(
  'homepage featured routing native Astro regression',
  { timeout: 900000 },
  async t => {
    const workspace = mkdtempSync(
      join(
        dirname(root.replace(/\/$/, '')),
        '.vh-homepage-routing-test-'
      )
    );

    try {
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

      const report = join(workspace, 'test-evidence');
      const policy = join(report, 'policy');

      mkdirSync(policy, { recursive: true });

      writeFileSync(
        join(
          policy,
          'featured-experience-inventory.json'
        ),
        JSON.stringify(inventory)
      );

      const configurePath = join(
        report,
        'configure-fixture.py'
      );

      const validatePath = join(
        report,
        'validate-fixture.py'
      );

      writeFileSync(
        configurePath,
        configureFixture
      );

      writeFileSync(
        validatePath,
        validateFixture
      );

      const env = {
        ROOT: root,
        WORKDIR: workspace,
        REPORT: report,
        POLICY: policy
      };

      const expectedPages = {
        A: 36,
        B: 36,
        C: 36,
        D: 36,
        E: 20,
        F: 52
      };

      const observations = [];

      for (const scenario of [
        'A', 'B', 'C', 'D', 'E', 'F'
      ]) {
        await t.test(
          `publication scenario ${scenario}`,
          { timeout: 180000 },
          () => {
            execute(
              'python3',
              [configurePath, scenario],
              workspace,
              env
            );

            rmSync(
              join(workspace, 'dist'),
              { recursive: true, force: true }
            );

            execute(
              join(
                workspace,
                'node_modules/.bin/astro'
              ),
              ['build'],
              workspace,
              env
            );

            execute(
              'python3',
              [validatePath, scenario],
              workspace,
              env
            );

            const summary = JSON.parse(
              readFileSync(
                join(
                  report,
                  `summary-${scenario}.json`
                ),
                'utf8'
              )
            );

            assert.equal(summary.passed, true);
            assert.equal(
              summary.featuredCardsValidated,
              36
            );

            assert.equal(
              summary.productionPages,
              expectedPages[scenario] + publishedSupportingPages
            );

            assert.equal(
              summary.developmentPagesGenerated,
              0
            );

            assert.equal(
              summary.legacyRoutesPreserved,
              15
            );

            const rows = JSON.parse(
              readFileSync(
                join(
                  report,
                  `observations-${scenario}.json`
                ),
                'utf8'
              )
            );

            assert.equal(rows.length, 36);

            observations.push(...rows);

            console.log(
              `PASS: Scenario ${scenario}: 36 featured cards`
            );
          }
        );
      }

      assert.equal(observations.length, 216);

      assert.equal(
        observations.filter(row => row.passed).length,
        216
      );

      const counts = {
        'previous-localized': 0,
        'seo-target': 0,
        'wordpress-legacy': 0,
        'editorial-partner': 0,
        unavailable: 0
      };

      for (const row of observations) {
        counts[row.destinationKind]++;
      }

      assert.deepEqual(counts, {
        'previous-localized': 33,
        'seo-target': 66,
        'wordpress-legacy': 66,
        'editorial-partner': 18,
        unavailable: 33
      });

      assert.equal(
        observations.filter(
          row => row.languageNotice
        ).length,
        22
      );

      console.log(
        'PASS: 216 native featured card observations'
      );

      console.log(
        'PASS: All six publication configurations'
      );

      console.log(
        'PASS: 22 German language disclosures'
      );
    } finally {
      rmSync(workspace, {
        recursive: true,
        force: true
      });
    }
  }
);
