# Visit Hurghada development

- Work in `website/`. Read its `AGENTS.md` and the [migration roadmap](website/docs/engineering/migration-roadmap.md) before changing transfer checkout, publication, or redirects.
- Keep Astro and the current EN/DE registries. Verify localized routes, canonical URLs, alternates, sitemap entries, and legacy URL behavior together when changing a publication gate.
- Use only approved, sourced directional tariffs and capacities from the transfer catalog. Keep browser quotes and booking intake on the same validation rules. Use synthetic contact details and isolated services for tests.
- Use the Node version in Astro CI. From `website/`, run `CI=true npm run validate`, `npm run build:booking-server`, and `npm run check:booking-server`. Include MariaDB integration evidence when changing intake or persistence. Record test evidence and remaining dependencies in the engineering docs.
- Target `main` through a feature branch and pull request. Keep public deployment, production DNS, and WordPress cutover outside ordinary development work.
