# Category routing regression evidence

Baseline: Astro CI #8 (47395811921), commit f3b9e189c899703b06da4c1494b4aceac03d2080, passed on 2026-12-04. Registration coverage was 100%; regression suite, production build and development-route exclusion passed.

Run from website: `npm run test:category-activation`, `npm run test:registration`, `npm test`, `npm run build`.

The suite exercises 192 gate combinations across six categories and two locales, strict boolean gates, canonical paths, malformed inputs, independent locale activation and deactivation using an in-memory Vite registry, duplicate-path rejection, migration-independent category resolution and unpublished destination suppression. The actual registry is never written by the tests.

The category destination API returns null when unavailable. The existing generic language switcher returns a non-equivalent homepage fallback; this is not a public category destination. This distinction is preserved pending any separate change to the generic language-switching contract. Synthetic activation validates routing logic, not the existence of newly published Astro pages. No category publication or deployment is authorized by these tests.

The additional tests in this commit require a fresh CI run before their results can be considered verified.
