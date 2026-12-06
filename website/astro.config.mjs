// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import developmentRoutes from './integrations/development-routes.mjs';

const bookingServer = process.env.VH_BOOKING_SERVER === '1';

export default defineConfig({
  ...(bookingServer ? { adapter: node({ mode: 'standalone' }) } : {}),
  integrations: [
    developmentRoutes(),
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
