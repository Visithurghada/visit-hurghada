import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

import {
  mkdtemp,
  mkdir,
  cp,
  readFile,
  writeFile,
  rm
} from 'node:fs/promises';

import {
  dirname,
  join,
  resolve
} from 'node:path';

import { fileURLToPath } from 'node:url';

const root = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '..'
);

const registryPath =
  'src/i18n/experience-registry.ts';

const seoRegistryPath =
  'src/data/seo-url-registry.json';

const sourceRegistry = JSON.parse(
  await readFile(
    join(root, seoRegistryPath),
    'utf8'
  )
);

const languages =
  sourceRegistry.supportedLanguages;

const ids = Object.keys(
  sourceRegistry.experiences
);

const expectedCount =
  ids.length * languages.length;

assert.ok(ids.length > 0);
assert.ok(languages.length > 0);

async function withRegistryFixture(
  state,
  callback
) {
  const workspace = await mkdtemp(
    join(root, '.registry-test-fixture-')
  );

  let server;

  try {
    await cp(
      join(root, 'src'),
      join(workspace, 'src'),
      { recursive: true }
    );

    await mkdir(
      join(workspace, 'public'),
      { recursive: true }
    );

    const file = join(
      workspace,
      registryPath
    );

    let source = await readFile(
      file,
      'utf8'
    );

    if (state !== null) {
      const anchor =
        'const published = ' +
        'isExperiencePublished(experienceId);';

      assert.equal(
        source.split(anchor).length,
        2,
        'Publication fixture anchor changed'
      );

      source = source.replace(
        anchor,
        `const published = ${state.published};`
      );

      const fixtureRegistry =
        structuredClone(sourceRegistry);

      fixtureRegistry.migrationActive =
        state.active;

      for (const entry of Object.values(
        fixtureRegistry.experiences
      )) {
        entry.publicationApproved =
          state.approved;

        entry.redirectActive = false;
      }

      await writeFile(
        join(workspace, seoRegistryPath),
        JSON.stringify(
          fixtureRegistry,
          null,
          2
        ) + '\n'
      );
    }

    if (state?.exportGuard === true) {
      const anchor =
        'function requirePublishedPathname(';

      assert.equal(
        source.split(anchor).length,
        2
      );

      source = source.replace(
        anchor,
        'export ' + anchor
      );
    }

    await writeFile(file, source);

    server = await createServer({
      root: workspace,
      configFile: false,
      cacheDir: join(
        workspace,
        '.vite-cache'
      ),
      server: {
        middlewareMode: true,
        watch: null,
        hmr: false
      },
      appType: 'custom'
    });

    const registry =
      await server.ssrLoadModule(
        '/src/i18n/experience-registry.ts'
      );

    const previous =
      await server.ssrLoadModule(
        '/src/i18n/experience-routes.ts'
      );

    const planned =
      await server.ssrLoadModule(
        '/src/i18n/seo-experience-routes.mjs'
      );

    const publicRoutes =
      await server.ssrLoadModule(
        '/src/i18n/public-experience-routes.ts'
      );

    const generation =
      await server.ssrLoadModule(
        '/src/i18n/seo-page-generation.ts'
      );

    const previews =
      await server.ssrLoadModule(
        '/src/i18n/experience-preview-routes.ts'
      );

    await callback({
      registry,
      previous,
      planned,
      publicRoutes,
      generation,
      previews
    });
  } finally {
    try {
      if (server) {
        await server.close();
      }
    } finally {
      await rm(workspace, {
        recursive: true,
        force: true
      });
    }
  }
}

test(
  'Actual registry: publication-aware route inventory',
  async () => {
    await withRegistryFixture(
      null,
      async ({
        registry,
        previous,
        publicRoutes,
        previews
      }) => {
        const inventory =
          registry.getExperiencePreviewInventory();

        assert.equal(
          inventory.length,
          expectedCount
        );

        const expectedPublished = [];
        const previewPaths = new Set();

        for (const experience of inventory) {
          const {
            id,
            language,
            published,
            pathname,
            publicPathname
          } = experience;

          assert.equal(
            pathname,
            previous.getExperienceUrl(
              id,
              language
            )
          );

          assert.equal(
            publicPathname,
            publicRoutes.getPublicExperiencePath(
              experience
            )
          );

          const previewPath =
            previews.getExperiencePreviewPath(
              id,
              language
            );

          previewPaths.add(previewPath);

          assert.equal(
            previews.shouldNoindexExperience(
              published,
              previewPath
            ),
            true
          );

          const actual =
            registry.getLocalizedExperience(
              id,
              language
            );

          if (published) {
            assert.ok(actual);

            assert.equal(
              typeof publicPathname,
              'string'
            );

            assert.equal(
              actual.publicPathname,
              publicPathname
            );

            expectedPublished.push({
              experienceId: id,
              language,
              pathname: publicPathname
            });
          } else {
            assert.equal(
              publicPathname,
              null
            );

            assert.equal(actual, null);
          }
        }

        assert.equal(
          previewPaths.size,
          expectedCount
        );

        const sortRoutes = routes =>
          routes.map(item =>
            JSON.stringify([
              item.experienceId,
              item.language,
              item.pathname
            ])
          ).sort();

        assert.deepEqual(
          sortRoutes(
            registry.getPublishedExperienceRoutes()
          ),
          sortRoutes(expectedPublished)
        );
      }
    );
  }
);

for (const published of [false, true]) {
  for (const active of [false, true]) {
    for (const approved of [false, true]) {
      const state = {
        published,
        active,
        approved
      };

      test(
        `Registry matrix: published=${published}, active=${active}, approved=${approved}`,
        async () => {
          await withRegistryFixture(
            state,
            async ({
              registry,
              previous,
              planned,
              publicRoutes,
              generation,
              previews
            }) => {
              const inventory =
                registry.getExperiencePreviewInventory();

              assert.equal(
                inventory.length,
                expectedCount
              );

              const expectedRoutes = [];
              const identities = new Set();
              const previewPaths = new Set();

              for (const item of inventory) {
                const { id, language } = item;

                identities.add(
                  `${id}:${language}`
                );

                const oldPath =
                  previous.getExperienceUrl(
                    id,
                    language
                  );

                const seoPath =
                  planned.getPlannedExperiencePath(
                    id,
                    language
                  );

                const eligible =
                  published &&
                  active &&
                  approved;

                const expected = !published
                  ? null
                  : eligible
                    ? seoPath
                    : oldPath;

                assert.equal(
                  item.published,
                  published
                );

                assert.equal(
                  item.pathname,
                  oldPath
                );

                assert.equal(
                  item.publicPathname,
                  expected
                );

                assert.equal(
                  publicRoutes.getPublicExperiencePath(
                    item
                  ),
                  expected
                );

                assert.equal(
                  generation.shouldGenerateSeoExperience(
                    item
                  ),
                  eligible
                );

                const actual =
                  registry.getLocalizedExperience(
                    id,
                    language
                  );

                const route =
                  publicRoutes.getPublicExperienceRoute(
                    item
                  );

                if (published) {
                  assert.ok(actual);
                  assert.ok(route);

                  assert.equal(
                    actual.publicPathname,
                    expected
                  );

                  assert.equal(
                    route.pathname,
                    expected
                  );

                  assert.equal(
                    route.kind,
                    eligible
                      ? 'seo-target'
                      : 'previous-localized'
                  );

                  assert.equal(
                    route.absoluteUrl,
                    new URL(
                      expected,
                      sourceRegistry.siteUrl
                    ).href
                  );

                  expectedRoutes.push({
                    experienceId: id,
                    language,
                    pathname: expected
                  });
                } else {
                  assert.equal(actual, null);
                  assert.equal(route, null);
                }

                const previewPath =
                  previews.getExperiencePreviewPath(
                    id,
                    language
                  );

                previewPaths.add(previewPath);

                assert.ok(
                  previewPath.startsWith(
                    `/dev/experiences/preview/${language}/`
                  )
                );

                assert.equal(
                  previews.shouldNoindexExperience(
                    published,
                    previewPath
                  ),
                  true
                );
              }

              assert.equal(
                identities.size,
                expectedCount
              );

              assert.equal(
                previewPaths.size,
                expectedCount
              );

              for (const language of languages) {
                assert.equal(
                  registry.getPublishedExperiences(
                    language
                  ).length,
                  published ? ids.length : 0
                );
              }

              const actualRoutes =
                registry.getPublishedExperienceRoutes();

              assert.equal(
                actualRoutes.length,
                published ? expectedCount : 0
              );

              const normalize = routes =>
                routes.map(item =>
                  JSON.stringify([
                    item.experienceId,
                    item.language,
                    item.pathname
                  ])
                ).sort();

              assert.deepEqual(
                normalize(actualRoutes),
                normalize(expectedRoutes)
              );

              assert.equal(
                new Set(
                  actualRoutes.map(
                    item => item.pathname
                  )
                ).size,
                actualRoutes.length
              );
            }
          );
        }
      );
    }
  }
}

test(
  'Published inventory: missing public pathname fails closed',
  async () => {
    await withRegistryFixture(
      {
        published: true,
        active: true,
        approved: true,
        exportGuard: true
      },
      async ({
        registry,
        previous,
        planned
      }) => {
        const id = ids[0];
        const language = languages[0];

        const invalidValues = [
          null,
          undefined,
          '',
          false,
          0,
          {},
          []
        ];

        for (const publicPathname of invalidValues) {
          assert.throws(
            () =>
              registry.requirePublishedPathname({
                id,
                language,
                publicPathname
              }),
            /Published experience has no public pathname/
          );
        }

        const validPaths = [
          previous.getExperienceUrl(
            id,
            language
          ),
          planned.getPlannedExperiencePath(
            id,
            language
          )
        ];

        for (const publicPathname of validPaths) {
          assert.equal(
            registry.requirePublishedPathname({
              id,
              language,
              publicPathname
            }),
            publicPathname
          );
        }
      }
    );
  }
);
