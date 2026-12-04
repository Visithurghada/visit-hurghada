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

const registry = JSON.parse(
  readFileSync(
    join(root, 'src/data/seo-url-registry.json'),
    'utf8'
  )
);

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

const states = [
  '1-0-0',
  '1-0-1',
  '1-1-0',
  '1-1-1'
];

function createWorkspace(t) {
  // Keep temporary Astro projects outside the application
  // root to prevent development filesystem watcher reloads.
  // Use the parent directory to retain the same filesystem.
  const workspace = mkdtempSync(
    join(dirname(root), '.vh-card-regression-')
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

  const fixtureDirectory = join(
    workspace,
    'src/pages/qa-fixture'
  );

  mkdirSync(fixtureDirectory, {
    recursive: true
  });

  return {
    workspace,
    fixtureDirectory
  };
}

function build(workspace) {
  const result = spawnSync(
    process.execPath,
    [
      join(root, 'node_modules/astro', astroEntry),
      'build',
      '--outDir',
      join(workspace, 'dist')
    ],
    {
      cwd: workspace,
      encoding: 'utf8',
      timeout: 120000,
      maxBuffer: 16 * 1024 * 1024,
      env: {
        ...process.env,
        ASTRO_TELEMETRY_DISABLED: '1'
      }
    }
  );

  if (result.error) {
    throw result.error;
  }

  return {
    status: result.status,
    output:
      (result.stdout ?? '') +
      '\n' +
      (result.stderr ?? '')
  };
}

const publishedFixture = "---\nimport ExperienceCard from '../../components/experiences/ExperienceCard.astro';\n\nimport {\n  getExperiencePreviewInventory\n} from '../../i18n/experience-registry.ts';\n\nimport {\n  resolvePublicExperienceRoute\n} from '../../i18n/public-experience-routes.ts';\n\nconst inventory = getExperiencePreviewInventory();\n\nif (inventory.length !== 32) {\n  throw new Error('Unexpected fixture inventory.');\n}\n\nconst states = [\n  {\n    id: '1-0-0',\n    migrationActive: false,\n    publicationApproved: false\n  },\n  {\n    id: '1-0-1',\n    migrationActive: false,\n    publicationApproved: true\n  },\n  {\n    id: '1-1-0',\n    migrationActive: true,\n    publicationApproved: false\n  },\n  {\n    id: '1-1-1',\n    migrationActive: true,\n    publicationApproved: true\n  }\n];\n\nconst cards = states.flatMap(state =>\n  inventory.map(item => {\n    const route = resolvePublicExperienceRoute(\n      item.id,\n      item.language,\n      {\n        contentPublished: true,\n        migrationActive: state.migrationActive,\n        publicationApproved: state.publicationApproved\n      }\n    );\n\n    if (!route) {\n      throw new Error('Fixture public route missing.');\n    }\n\n    return {\n      state: state.id,\n      experience: {\n        ...item,\n        published: true,\n        preview: false,\n        publicPathname: route.pathname\n      }\n    };\n  })\n);\n---\n\n<!doctype html>\n<html lang=\"en\">\n  <head>\n    <meta charset=\"utf-8\" />\n    <meta name=\"robots\" content=\"noindex,nofollow\" />\n    <title>Isolated ExperienceCard Rendering Fixture</title>\n  </head>\n  <body>\n    <main>\n      {cards.map(({ state, experience }) => (\n        <article\n          data-fixture-card\n          data-state={state}\n          data-experience-id={experience.id}\n          data-language={experience.language}\n        >\n          <ExperienceCard experience={experience} />\n        </article>\n      ))}\n    </main>\n  </body>\n</html>\n";

const draftFixture = "---\nimport ExperienceCard from '../../components/experiences/ExperienceCard.astro';\n\nimport {\n  getExperiencePreviewInventory\n} from '../../i18n/experience-registry.ts';\n\nconst experiences = getExperiencePreviewInventory();\n\nif (experiences.length !== 32) {\n  throw new Error('Unexpected draft inventory.');\n}\n\nif (experiences.some(item =>\n  item.published || item.publicPathname !== null\n)) {\n  throw new Error('Unexpected published fixture content.');\n}\n---\n\n<!doctype html>\n<html lang=\"en\">\n  <head>\n    <meta charset=\"utf-8\" />\n    <meta name=\"robots\" content=\"noindex,nofollow\" />\n    <title>Draft ExperienceCard Fixture</title>\n  </head>\n  <body>\n    <main>\n      {experiences.map(experience => (\n        <article\n          data-fixture-card\n          data-state=\"draft\"\n          data-experience-id={experience.id}\n          data-language={experience.language}\n        >\n          <ExperienceCard experience={experience} />\n        </article>\n      ))}\n    </main>\n  </body>\n</html>\n";

const invalidFixture = "---\nimport ExperienceCard from '../../components/experiences/ExperienceCard.astro';\n\nimport {\n  getExperiencePreviewInventory\n} from '../../i18n/experience-registry.ts';\n\nconst experience = {\n  ...getExperiencePreviewInventory()[0],\n  published: true,\n  preview: false,\n  publicPathname: null\n};\n---\n\n<ExperienceCard experience={experience} />\n";

const emptyFixture = "---\nimport ExperienceCard from '../../components/experiences/ExperienceCard.astro';\n\nimport {\n  getExperiencePreviewInventory\n} from '../../i18n/experience-registry.ts';\n\nconst experience = {\n  ...getExperiencePreviewInventory()[0],\n  published: true,\n  preview: false,\n  publicPathname: ''\n};\n---\n\n<ExperienceCard experience={experience} />\n";

function attribute(tag, name) {
  const match = tag.match(
    new RegExp(
      '\\b' + name + '="([^"]*)"'
    )
  );

  return match?.[1] ?? null;
}

function parseCards(html) {
  const cards = [];
  let current = null;
  let articleDepth = 0;

  const tags = html.match(
    /<\/?(?:article|a)\b[^>]*>/gi
  ) ?? [];

  for (const tag of tags) {
    if (/^<article\b/i.test(tag)) {
      if (current) {
        articleDepth++;
      } else if (
        /\bdata-fixture-card(?:\s|=|>)/.test(tag)
      ) {
        current = {
          state: attribute(tag, 'data-state'),
          id: attribute(tag, 'data-experience-id'),
          language: attribute(tag, 'data-language'),
          anchors: []
        };

        articleDepth = 1;
      }
    } else if (
      /^<\/article\b/i.test(tag) &&
      current
    ) {
      articleDepth--;

      if (articleDepth === 0) {
        cards.push(current);
        current = null;
      }
    } else if (
      /^<a\b/i.test(tag) &&
      current
    ) {
      current.anchors.push(
        attribute(tag, 'href')
      );
    }
  }

  assert.equal(current, null);

  return cards;
}

test(
  'ExperienceCard: all published migration states render correct public destinations',
  { timeout: 180000 },
  t => {
    const {
      workspace,
      fixtureDirectory
    } = createWorkspace(t);

    writeFileSync(
      join(fixtureDirectory, 'cards.astro'),
      publishedFixture
    );

    const result = build(workspace);

    assert.equal(
      result.status,
      0,
      result.output
    );

    const html = readFileSync(
      join(
        workspace,
        'dist/qa-fixture/cards/index.html'
      ),
      'utf8'
    );

    const cards = parseCards(html);

    const expectedIdentities = new Set(
      states.flatMap(state =>
        Object.keys(registry.experiences)
          .flatMap(id =>
            registry.supportedLanguages.map(
              language =>
                [state, id, language].join(':')
            )
          )
      )
    );

    assert.equal(
      cards.length,
      expectedIdentities.size
    );

    const actualIdentities = new Set();

    for (const card of cards) {
      const identity = [
        card.state,
        card.id,
        card.language
      ].join(':');

      assert.ok(
        !actualIdentities.has(identity),
        'Duplicate card: ' + identity
      );

      actualIdentities.add(identity);

      const route = registry.experiences[card.id]
        .localized[card.language];

      const expected = card.state === '1-1-1'
        ? route.pathname
        : route.previousPath;

      assert.deepEqual(
        card.anchors,
        [expected, expected, expected],
        'Incorrect public destination: ' + identity
      );
    }

    assert.deepEqual(
      actualIdentities,
      expectedIdentities
    );
  }
);

const rejectionCases = [
  {
    name: 'unpublished production card',
    fixture: draftFixture,
    expected: 'Unpublished experience card:'
  },
  {
    name: 'published card with null public pathname',
    fixture: invalidFixture,
    expected:
      'Published experience card has no public pathname:'
  },
  {
    name: 'published card with empty public pathname',
    fixture: emptyFixture,
    expected:
      'Published experience card has no public pathname:'
  }
];

for (const scenario of rejectionCases) {
  test(
    'ExperienceCard rejects ' + scenario.name,
    { timeout: 180000 },
    t => {
      const {
        workspace,
        fixtureDirectory
      } = createWorkspace(t);

      writeFileSync(
        join(fixtureDirectory, 'invalid.astro'),
        scenario.fixture
      );

      const result = build(workspace);

      assert.equal(
        typeof result.status,
        'number',
        result.output
      );

      assert.notEqual(
        result.status,
        0,
        'Invalid card unexpectedly rendered.'
      );

      assert.ok(
        result.output.includes(scenario.expected),
        result.output
      );
    }
  );
}
