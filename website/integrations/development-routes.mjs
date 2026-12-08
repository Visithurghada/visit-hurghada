// @ts-check

const editorialRoute = Object.freeze({
  pattern: "/dev/content/[lang]/[page]",
  entrypoint: "./src/development-pages/dev/content/[lang]/[page].astro"
});

const experienceReviewRoute = Object.freeze({
  pattern: "/dev/experiences/preview/[lang]/[slug]",
  entrypoint: "./src/development-pages/dev/experiences/preview/[lang]/[slug].astro"
});

const routes = Object.freeze([
  editorialRoute,
  {
    pattern: "/dev/transfers-[lang]",
    entrypoint: "./src/development-pages/dev/transfers-[lang].astro"
  },
  {
    pattern: "/dev/consent-[lang]",
    entrypoint: "./src/development-pages/dev/consent-[lang].astro"
  },
  {
    pattern: "/dev/currency-consent/[test]",
    entrypoint: "./src/development-pages/dev/currency-consent/[test].astro"
  },
  {
    pattern: "/dev/experiences/[audit]",
    entrypoint: "./src/development-pages/dev/experiences/[audit]/index.astro"
  },
  {
    pattern: "/dev/experiences/cards/[lang]",
    entrypoint: "./src/development-pages/dev/experiences/cards/[lang].astro"
  },
  experienceReviewRoute,
  {
    pattern: "/dev/external-services/[test]",
    entrypoint: "./src/development-pages/dev/external-services/[test].astro"
  },
  {
    pattern: "/dev/legal-[lang]",
    entrypoint: "./src/development-pages/dev/legal-[lang].astro"
  },
  {
    pattern: "/dev/legal/[directory]",
    entrypoint: "./src/development-pages/dev/legal/[directory].astro"
  },
  {
    pattern: "/dev/legal/[lang]/[document]",
    entrypoint: "./src/development-pages/dev/legal/[lang]/[document].astro"
  }
].map(route => Object.freeze(route)));

/**
 * @param {{ editorialReview?: boolean, privateStaging?: boolean }} options
 * @returns {import("astro").AstroIntegration}
 */
export default function developmentRoutes({ editorialReview = false, privateStaging = false } = {}) {
  return {
    name: "visit-hurghada-development-routes",

    hooks: {
      "astro:config:setup": ({
        command,
        injectRoute,
        logger
      }) => {
        const selected = command === "dev" ? routes
          : command === "build" && privateStaging ? [...routes.filter(route =>
            route === editorialRoute || route === experienceReviewRoute || route.pattern === "/dev/transfers-[lang]")] :
          command === "build" && editorialReview === true ? [editorialRoute, experienceReviewRoute] : [];
        if (selected.length === 0) {
          logger.info("Development routes excluded.");
          return;
        }

        for (const route of selected) {
          injectRoute({
            pattern: route.pattern,
            entrypoint: route.entrypoint,
            prerender: true
          });
        }

        logger.info(
          `Registered ${selected.length} review or development routes.`
        );
      }
    }
  };
}
