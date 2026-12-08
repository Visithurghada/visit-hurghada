import manifest from '../../data/phase-a-routes.json';
import business from '../../data/business-config.json';

export function GET() {
  const urls = Object.values(manifest.pages).flatMap(page => [page.en.path, page.de.path]);
  const body = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.sort().map(path => `  <url><loc>${new URL(path, business.website).href}</loc></url>`), '</urlset>'].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
