# WordPress migration audit

Observed on December 8, 2026 against the live public WordPress sitemap and Astro baseline `7f8bbef`. The [migration matrix](wordpress-migration-matrix.csv) lists every URL in the 62-entry sitemap plus known localized Astro targets. The matrix records 105 rows because one original URL can map to two localized targets. Eight rows resolve in the public build, 62 in the editorial build, and 35 live source URLs still need a disposition. All 62 source URLs returned HTTP 200 on the direct read-only probe.

The sitemap contains 18 opaque WooCommerce product URLs and 17 additional unmapped public pages or utilities. Confirm the products' identities and whether the corresponding workflows should be retained, replaced or retired before assigning redirects. The probes did not submit forms or sign in. They establish HTML availability and search metadata observations. Account, payment and booking workflow parity and URLs absent from public sitemap or source registries still require review.

The review build now renders the ten existing localized legal drafts under its noindex editorial routes with links from the review index and between translations. The production legal routes still follow the publication manifest. The matrix uses the registered editorial slugs for experience previews and preserves proposed public paths independently. No redirects were activated by this audit.

## Reproduce

From `website/`, build the normal site and retain its output in a temporary directory. Build the editorial review site separately. Retrieve the current public sitemap and run the matrix generator:

```sh
curl -fsS https://visit-hurghada.de/sitemap.xml -o /tmp/vh-sitemap.xml
python3 scripts/audit-wordpress-migration.py /tmp/vh-sitemap.xml /path/to/public-build /path/to/editorial-build docs/engineering/wordpress-migration-matrix.csv
```

The generator compares emitted HTML and root-relative image references. Browser workflow, visual and performance evidence belongs to the staging QA phase. Liveaboard photography, departure-specific rates, inclusions and charter allocation rules remain owner dependencies.
