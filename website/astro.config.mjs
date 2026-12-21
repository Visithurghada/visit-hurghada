// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import developmentRoutes from './integrations/development-routes.mjs';

const bookingServer = process.env.VH_BOOKING_SERVER === '1';
const allowedDomains = [process.env.BOOKING_ADMIN_ORIGIN, process.env.BOOKING_CUSTOMER_ORIGIN]
  .flatMap(value => {
    if (!bookingServer || !value || !URL.canParse(value)) return [];
    const origin = new URL(value);
    return origin.protocol === 'https:' && origin.origin === value
      ? [{ hostname: origin.hostname, protocol: /** @type {const} */ ('https'), port: origin.port || '443' }] : [];
  });

export default defineConfig({
  ...(allowedDomains.length ? { security: { allowedDomains } } : {}),
  ...(bookingServer ? { adapter: node({ mode: 'standalone' }) } : {}),
  vite: {
    plugins: [{
      name: 'visit-hurghada-astro-actions-build-mode',
      enforce: 'pre',
      transform(source, id) {
        if (!/\/node_modules\/astro\/dist\/actions\/runtime\/(?:client|server)\.js$/.test(id)) return;
        // Direct Vite flag reads prevent the actions runtime from embedding ambient variables in SSR output.
        const code = source.replace(/import\.meta\.env\?\.(PROD|DEV)\b/g, 'import.meta.env.$1');
        if (code !== source) return { code, map: null };
      }
    }]
  },
  integrations: [
    developmentRoutes({ editorialReview: process.env.PUBLIC_VH_EDITORIAL_REVIEW === "1" && !bookingServer,
      privateStaging: bookingServer && process.env.VH_PRIVATE_STAGING === "1" }),
    {
      name: 'visit-hurghada-booking-endpoint',
      hooks: {
        'astro:config:setup': ({ injectRoute }) => {
          if (bookingServer) {
            for (const pattern of ['/en/manage-booking/', '/de/buchung-verwalten/']) {
              injectRoute({ pattern, entrypoint: './src/server/customer-portal-page.astro', prerender: false });
            }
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
            injectRoute({ pattern: '/admin/commercial/', entrypoint: './src/server/commercial-readiness-page.astro', prerender: false });
            injectRoute({ pattern: '/admin/liveaboard/', entrypoint: './src/server/liveaboard-admin-page.astro', prerender: false });
            injectRoute({ pattern: '/api/synthetic-payment-events', entrypoint: './src/server/synthetic-payment-endpoint.ts', prerender: false });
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
