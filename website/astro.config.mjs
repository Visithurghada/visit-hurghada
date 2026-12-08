// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import developmentRoutes from './integrations/development-routes.mjs';

const bookingServer = process.env.VH_BOOKING_SERVER === '1';
const configuredAdminOrigin = bookingServer && process.env.BOOKING_ADMIN_ORIGIN;
const adminOrigin = configuredAdminOrigin && URL.canParse(configuredAdminOrigin)
  ? new URL(configuredAdminOrigin) : null;
const adminDomain = adminOrigin?.protocol === 'https:' && adminOrigin.origin === configuredAdminOrigin
  ? { hostname: adminOrigin.hostname, protocol: /** @type {const} */ ('https'), port: adminOrigin.port || '443' }
  : null;

export default defineConfig({
  ...(adminDomain ? { security: { allowedDomains: [adminDomain] } } : {}),
  ...(bookingServer ? { adapter: node({ mode: 'standalone' }) } : {}),
  integrations: [
    developmentRoutes({ editorialReview: process.env.PUBLIC_VH_EDITORIAL_REVIEW === "1" && !bookingServer,
      privateStaging: bookingServer && process.env.VH_PRIVATE_STAGING === "1" }),
    {
      name: 'visit-hurghada-booking-endpoint',
      hooks: {
        'astro:config:setup': ({ injectRoute }) => {
          if (bookingServer) {
            injectRoute({
              pattern: '/admin/bookings/[...reference]',
              entrypoint: './src/server/booking-admin-page.astro',
              prerender: false
            });
            injectRoute({
              pattern: '/admin/products/[...id]',
              entrypoint: './src/server/product-admin-page.astro',
              prerender: false
            });
            injectRoute({
              pattern: '/admin/pricing/[...rate]',
              entrypoint: './src/server/pricing-admin-page.astro',
              prerender: false
            });
            injectRoute({
              pattern: '/admin/availability/',
              entrypoint: './src/server/availability-admin-page.astro',
              prerender: false
            });
            injectRoute({
              pattern: '/admin/catalog-releases/[...id]',
              entrypoint: './src/server/catalog-release-admin-page.astro',
              prerender: false
            });
            injectRoute({
              pattern: '/admin/suppliers/[...id]',
              entrypoint: './src/server/supplier-admin-page.astro',
              prerender: false
            });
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
