// @ts-check

const routes = Object.freeze([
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
  {
    pattern: "/dev/experiences/preview/[lang]/[slug]",
    entrypoint: "./src/development-pages/dev/experiences/preview/[lang]/[slug].astro"
  },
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

/** @returns {import("astro").AstroIntegration} */
export default function developmentRoutes() {
  return {
    name: "visit-hurghada-development-routes",

    hooks: {
      "astro:config:setup": ({
        command,
        injectRoute,
        logger
      }) => {
        if (command !== "dev") {
          logger.info("Development routes excluded.");
          return;
        }

        for (const route of routes) {
          injectRoute({
            pattern: route.pattern,
            entrypoint: route.entrypoint,
            prerender: true
          });
        }

        logger.info(
          `Registered ${routes.length} development routes.`
        );
      }
    }
  };
}
