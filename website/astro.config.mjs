// @ts-check
import { defineConfig } from 'astro/config';
import developmentRoutes from './integrations/development-routes.mjs';

// https://astro.build/config
export default defineConfig({
  integrations: [
    developmentRoutes()
  ]
});
