// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import developmentRoutes from './integrations/development-routes.mjs';

const bookingServer = process.env.VH_BOOKING_SERVER === '1';

export default defineConfig({
  ...(bookingServer && process.env.VH_BOOKING_STAGING_ARTIFACT === "1" ? { outDir: "./.vh-booking-staging" } : {}),
  ...(bookingServer ? { adapter: node({ mode: 'standalone' }) } : {}),
  integrations: [
    developmentRoutes({ editorialReview: process.env.PUBLIC_VH_EDITORIAL_REVIEW === "1" && !bookingServer }),
    {
      name: 'visit-hurghada-booking-endpoint',
      hooks: {
        'astro:config:setup': ({ injectRoute }) => {
          if (bookingServer) {
            injectRoute({
              pattern: '/api/booking-requests',
              entrypoint: './src/server/booking-request-endpoint.ts',
              prerender: false
            });
          }
        }
      }
    }
  ]
});
