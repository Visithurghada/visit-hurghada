import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { dev } from "astro";
import { chromium } from "playwright";

const registryPath = new URL("../src/data/category-registry.json", import.meta.url);

async function startSite(t, fixtures = {}) {
  const server = await dev({
    server: { host: "127.0.0.1", port: 0 },
    vite: {
      plugins: [{
        name: "category-page-test-registry",
        enforce: "pre",
        transform(_source, id) {
          const fixture = Object.entries(fixtures).find(([file]) => id.endsWith(`/src/data/${file}`));
          return fixture ? JSON.stringify(fixture[1]) : undefined;
        }
      }]
    }
  });
  t.after(() => server.stop());
  return pathname => fetch(`http://127.0.0.1:${server.address.port}${pathname}`);
}

test("unapproved categories stay out of public navigation and the sitemap", { timeout: 30000 }, async t => {
  const get = await startSite(t);
  const registry = JSON.parse(await readFile(registryPath, "utf8"));
  for (const language of ["en", "de"]) {
    const home = await (await get(`/${language}/`)).text();
    assert.match(home, new RegExp(`rel="canonical" href="https://visit-hurghada.de/${language}/"`));
    assert.match(home, /hreflang="en"/);
    assert.match(home, /hreflang="de"/);
    for (const category of Object.values(registry.categories)) {
      const { pathname, publicationApproved } = category.localized[language];
      if (publicationApproved) continue;
      assert.doesNotMatch(home, new RegExp(`href="${pathname}"`));
      assert.equal((await get(pathname)).status, 404);
    }
  }

  const sitemap = await (await get("/sitemap.xml")).text();
  assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]), [
    "https://visit-hurghada.de/de/",
    "https://visit-hurghada.de/de/flughafentransfer/",
    "https://visit-hurghada.de/de/kontakt/",
    "https://visit-hurghada.de/en/",
    "https://visit-hurghada.de/en/contact/",
    "https://visit-hurghada.de/en/transfers/"
  ]);
  assert.match(await (await get("/en/checkout/")).text(), /name="robots" content="noindex, nofollow"/);
});

test("approved bilingual Transfers pages have reciprocal alternates and remain quote-only", { timeout: 30000 }, async t => {
  const get = await startSite(t);
  const routes = { en: "/en/transfers/", de: "/de/flughafentransfer/" };
  for (const [language, pathname] of Object.entries(routes)) {
    const response = await get(pathname);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.ok(html.includes(`rel="canonical" href="https://visit-hurghada.de${pathname}"`));
    for (const [locale, alternate] of Object.entries(routes)) {
      assert.ok(html.includes(`hreflang="${locale}" href="https://visit-hurghada.de${alternate}"`));
    }
    assert.ok((await (await get(`/${language}/`)).text()).includes(`href="${pathname}"`));
    assert.match(html, /<form data-transfer-checkout\b/);
    assert.match(html, /Booking requests are currently unavailable|Buchungsanfragen sind derzeit nicht verfügbar/);
    assert.doesNotMatch(html, /data-transfer-request\b/);
  }
});

test("category rendering and discovery follow independent language approvals", { timeout: 30000 }, async t => {
  const registry = JSON.parse(await readFile(registryPath, "utf8"));
  Object.assign(registry.categories.tours.localized.de, {
    contentStatus: "published",
    publicationApproved: true,
    routeImplemented: true,
    enabled: true
  });
  const get = await startSite(t, { "category-registry.json": registry });
  const response = await get("/de/ausfluege/");
  const page = await response.text();
  assert.equal(response.status, 200);
  assert.match(page, /<h1\b[^>]*>Touren &amp; Ausflüge<\/h1>/);
  assert.match(page, /rel="canonical" href="https:\/\/visit-hurghada.de\/de\/ausfluege\/"/);
  assert.match(page, /hreflang="de" href="https:\/\/visit-hurghada.de\/de\/ausfluege\/"/);
  assert.doesNotMatch(page, /<link rel="alternate" hreflang="en"/);
  assert.doesNotMatch(page, /href="\/de\/trip\//);
  assert.equal((await get("/en/tours/")).status, 404);
  const redirect = await fetch(new URL("/de/touren/", response.url), { redirect: "manual" });
  assert.equal(redirect.status, 301);
  assert.equal(redirect.headers.get("location"), "/de/ausfluege/");
  assert.match(await (await get("/de/")).text(), /href="\/de\/ausfluege\/"/);
  assert.match(await (await get("/sitemap.xml")).text(), /<loc>https:\/\/visit-hurghada.de\/de\/ausfluege\/<\/loc>/);
});

test("approved localized experience destinations receive direct legacy redirects", { timeout: 30000 }, async t => {
  const fixtures = {};
  for (const file of [
    "seo-url-registry.json", "experiences/metadata.json",
    "experiences/en/3072.json", "experiences/de/3072.json"
  ]) {
    fixtures[file] = JSON.parse(await readFile(new URL(`../src/data/${file}`, import.meta.url), "utf8"));
  }

  const registry = fixtures["seo-url-registry.json"];
  const entry = registry.experiences["3072"];
  registry.migrationActive = true;
  Object.assign(entry, { publicationApproved: true, contentStatus: "published", redirectActive: true });
  Object.assign(fixtures["experiences/metadata.json"].experiences["3072"], {
    publicationApproved: true, contentStatus: "published"
  });
  fixtures["experiences/en/3072.json"].status = "published";
  fixtures["experiences/de/3072.json"].status = "published";

  const get = await startSite(t, fixtures);
  for (const language of ["en", "de"]) {
    const localized = entry.localized[language];
    const page = await get(localized.pathname);
    assert.equal(page.status, 200);
    assert.equal(await page.text().then(html => html.includes(`href="${localized.absoluteUrl}"`)), true);
    for (const source of [localized.previousPath, ...(language === "en" ? [entry.legacyPath] : [])]) {
      const redirect = await fetch(new URL(source, page.url), { redirect: "manual" });
      assert.equal(redirect.status, 301);
      assert.equal(redirect.headers.get("location"), localized.pathname);
    }
  }
});

test("editorial review gates keep drafts out of production navigation and index discovery", { timeout: 30000 }, async t => {
  const get = await startSite(t);
  for (const language of ["en", "de"]) {
    const index = await get(`/dev/content/${language}/index/`);
    assert.equal(index.status, 200);
    const html = await index.text();
    assert.match(html, /name="robots" content="noindex, nofollow"/);
    for (const page of ["about", "contact", "faq", "blog", "arabic-phrases", "egypt-travel-tips"]) {
      assert.match(html, new RegExp(`href="/dev/content/${language}/${page}/"`));
      const preview = await get(`/dev/content/${language}/${page}/`);
      assert.equal(preview.status, 200);
      assert.match(await preview.text(), /name="robots" content="noindex, nofollow"/);
    }
    for (const id of ["terms", "privacy", "cancellation", "legal-notice", "cookies"]) {
      const reviewPath = `/dev/content/${language}/legal-${id}/`;
      assert.ok(html.includes(`href="${reviewPath}"`));
      const preview = await get(reviewPath);
      assert.equal(preview.status, 200);
      const review = await preview.text();
      assert.match(review, /name="robots" content="noindex, nofollow"/);
      assert.doesNotMatch(review, /rel="canonical"/);
      assert.ok(review.includes(`href="/dev/content/${language === "en" ? "de" : "en"}/legal-${id}/"`));
    }
    for (const id of ["destinations", "fitness-levels"]) {
      const reviewPath = `/dev/content/${language}/${id}/`;
      assert.ok(html.includes(`href="${reviewPath}"`));
      const preview = await get(reviewPath);
      assert.equal(preview.status, 200);
      const review = await preview.text();
      assert.match(review, /name="robots" content="noindex, nofollow"/);
      assert.doesNotMatch(review, /rel="canonical"/);
      if (id === "destinations") {
        assert.match(review, new RegExp(`href="/dev/experiences/preview/${language}/luxor-`));
      } else {
        assert.match(review, /5\. Extrem/);
      }
    }
    assert.equal((await get(`/${language}/faq/`)).status, 404);
    assert.doesNotMatch(await (await get(`/${language}/`)).text(), new RegExp(`href="/${language}/faq/"`));
  }
  assert.equal((await get("/faqs-2/")).status, 404);
  assert.equal((await get("/destination/")).status, 404);
  assert.equal((await get("/fitness-level-explanation/")).status, 404);
  assert.equal((await get("/en/fitness-levels/")).status, 404);
  assert.equal((await get("/de/fitnessstufen/")).status, 404);
  assert.doesNotMatch(await (await get("/sitemap.xml")).text(), /fitness-levels|fitnessstufen|\/destinations\//);
  assert.doesNotMatch(await (await get("/sitemap.xml")).text(), /\/(?:faq|blog)\//);
});

test("approved editorial locale and its approved alias render without substituting a draft translation", { timeout: 30000 }, async t => {
  const pages = JSON.parse(await readFile(new URL("../src/data/editorial/pages.json", import.meta.url), "utf8"));
  pages.faq.redirectApproved = true;
  pages.faq.localized.en.publicationApproved = true;
  const get = await startSite(t, { "editorial/pages.json": pages });
  const result = await get("/en/faq/");
  assert.equal(result.status, 200);
  const html = await result.text();
  assert.match(html, /canonical" href="https:\/\/visit-hurghada.de\/en\/faq\/"/);
  assert.match(html, /<summary\b[^>]*>How do I pay\?<\/summary>/);
  assert.doesNotMatch(html, /<link rel="alternate" hreflang="de"/);
  assert.equal((await get("/de/faq/")).status, 404);
  assert.match(await (await get("/en/")).text(), /href="\/en\/faq\/"/);
  assert.match(await (await get("/sitemap.xml")).text(), /<loc>https:\/\/visit-hurghada.de\/en\/faq\/<\/loc>/);

  const redirect = await fetch(new URL("/faqs-2/", result.url), { redirect: "manual" });
  assert.equal(redirect.status, 301);
  assert.equal(redirect.headers.get("location"), "/en/faq/");
});

test("approved Contact pages link to each other in English and German", { timeout: 30000 }, async t => {
  const get = await startSite(t);
  for (const [language, path, alternate] of [
    ["en", "/en/contact/", "/de/kontakt/"],
    ["de", "/de/kontakt/", "/en/contact/"]
  ]) {
    const response = await get(path);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.ok(html.includes('href="mailto:info@visit-hurghada.de"'));
    assert.ok(html.includes('rel="alternate" hreflang="' + (language === "en" ? "de" : "en")
      + '" href="https://visit-hurghada.de' + alternate + '"'));
    assert.ok((await (await get("/" + language + "/")).text()).includes('href="' + path + '"'));
  }
  assert.equal((await get("/contact-us-2/")).status, 404);
});

test("hotel and guide drafts have bilingual noindex previews behind category approval", { timeout: 30000 }, async t => {
  const get = await startSite(t);
  const routes = {
    en: { hotels: "/en/hotels/", guide: "/en/guide/" },
    de: { hotels: "/de/hotels/", guide: "/de/reisefuehrer/" }
  };
  for (const [language, paths] of Object.entries(routes)) {
    const index = await (await get(`/dev/content/${language}/index/`)).text();
    for (const [id, publicPath] of Object.entries(paths)) {
      const previewPath = `/dev/content/${language}/category-${id}/`;
      assert.ok(index.includes(`href="${previewPath}"`));
      const response = await get(previewPath);
      assert.equal(response.status, 200);
      const html = await response.text();
      assert.match(html, /name="robots" content="noindex, nofollow"/);
      assert.match(html, /<article[^>]*category-review/);
      assert.doesNotMatch(html, /rel="canonical"/);
      const peer = language === "en" ? "de" : "en";
      assert.ok(html.includes(`href="/dev/content/${peer}/category-${id}/" lang="${peer}" hreflang="${peer}"`));
      assert.equal((await get(publicPath)).status, 404);
    }
  }
  const registry = JSON.parse(await readFile(registryPath, "utf8"));
  for (const id of ["hotels", "guide"]) {
    Object.assign(registry.categories[id].localized.en, {
      contentStatus: "published", publicationApproved: true, routeImplemented: true, enabled: true
    });
  }
  const getApproved = await startSite(t, { "category-registry.json": registry });
  for (const [id, publicPath] of Object.entries(routes.en)) {
    const response = await getApproved(publicPath);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /<article[^>]*category-article/);
    assert.ok(html.includes(`rel="canonical" href="https://visit-hurghada.de${publicPath}"`));
    assert.equal((await getApproved(routes.de[id])).status, 404);
  }
});

test("experience category previews are localized, responsive and isolated from public discovery", { timeout: 60000 }, async t => {
  const registry = JSON.parse(await readFile(registryPath, "utf8"));
  const articles = JSON.parse(await readFile(new URL("../src/data/editorial/category-articles.json", import.meta.url), "utf8"));
  const seo = JSON.parse(await readFile(new URL("../src/data/seo-url-registry.json", import.meta.url), "utf8"));
  const get = await startSite(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  const sitemap = await (await get("/sitemap.xml")).text();
  const experienceIds = new Set();

  for (const id of ["activities", "tours", "diving"]) {
    const category = registry.categories[id];
    category.registeredExperienceIds.forEach(experienceId => experienceIds.add(experienceId));
    for (const language of ["en", "de"]) {
      const peer = language === "en" ? "de" : "en";
      const publicPath = category.localized[language].pathname;
      const previewPath = `/dev/content/${language}/category-${id}/`;
      const index = await get(`/dev/content/${language}/index/`);
      assert.ok((await index.text()).includes(`href="${previewPath}"`));

      const response = await page.goto(new URL(previewPath, index.url).href);
      assert.equal(response.status(), 200);
      assert.equal(await page.locator("html").getAttribute("lang"), language);
      assert.equal(await page.locator(".category-hero h1").textContent(), articles[id][language].title);
      assert.deepEqual(await page.locator(".planning-copy h2").allTextContents(),
        articles[id][language].sections.map(section => section.heading));
      assert.equal(await page.locator('meta[name="robots"]').getAttribute("content"), "noindex, nofollow");
      assert.equal(await page.locator('head link[rel="canonical"], head link[hreflang]').count(), 0);
      assert.equal(await page.locator(`nav a[hreflang="${peer}"]`).getAttribute("href"),
        `/dev/content/${peer}/category-${id}/`);
      assert.equal(await page.locator(".category-hero img").getAttribute("data-responsive-image"), "optimized");

      const cards = page.locator("[data-experience-card]");
      assert.deepEqual(await cards.evaluateAll(elements => elements.map(el => el.dataset.experienceId)),
        category.registeredExperienceIds);
      const detailLinks = await cards.locator("h3 a").evaluateAll(anchors => anchors.map(a => a.getAttribute("href")));
      for (const href of detailLinks) assert.ok(href.startsWith(`/dev/experiences/preview/${language}/`));
      for (const width of [360, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        assert.equal(await page.locator("html").evaluate(el => el.scrollWidth <= el.clientWidth), true);
        if (category.registeredExperienceIds.length > 1) {
          const first = await cards.first().boundingBox();
          const second = await cards.nth(1).boundingBox();
          assert.equal(width === 360 ? second.y > first.y : second.x > first.x, true);
        }
      }
      const detail = await get(detailLinks[0]);
      assert.equal(detail.status, 200);
      assert.match(await detail.text(), /name="robots" content="noindex, nofollow"/);
      assert.equal((await page.goto(detail.url)).status(), 200);
      const sectionHrefs = await page.locator(".experience-sections a").evaluateAll(anchors =>
        anchors.map(anchor => anchor.getAttribute("href")));
      assert.ok(sectionHrefs.includes("#experience-booking"));
      for (const href of sectionHrefs) assert.equal(await page.locator(href).count(), 1);
      const relatedLinks = await page.locator(".experience-related [data-experience-card] h3 a").evaluateAll(anchors =>
        anchors.map(anchor => anchor.getAttribute("href")));
      assert.ok(relatedLinks.every(href => href.startsWith(`/dev/experiences/preview/${language}/`)));
      assert.equal((await get(publicPath)).status, 404);
      assert.ok(!sitemap.includes(publicPath) && !sitemap.includes(previewPath));
    }
  }

  for (const [source, target] of Object.entries(registry.previousGeneralPaths)) {
    if (!["activities", "tours", "diving"].some(id => Object.values(registry.categories[id].localized)
      .some(locale => locale.pathname === target))) continue;
    const alias = await get(source);
    assert.equal(alias.status, 404);
    assert.equal(new URL(alias.url).pathname, source);
  }

  for (const id of experienceIds) {
    const experience = seo.experiences[id];
    if (experience.legacyPath) {
      const legacy = await get(experience.legacyPath);
      assert.equal(legacy.status, 200);
      assert.equal(new URL(legacy.url).pathname, experience.legacyPath);
    }
    for (const { pathname, previousPath } of Object.values(experience.localized)) {
      for (const path of [pathname, previousPath]) {
        assert.equal((await get(path)).status, 404);
        assert.ok(!sitemap.includes(path));
      }
    }
  }
});

test("approved category fixtures produce reciprocal public SEO without exposing unapproved experiences", { timeout: 30000 }, async t => {
  const registry = JSON.parse(await readFile(registryPath, "utf8"));
  const categories = ["activities", "tours", "diving"].map(id => registry.categories[id]);
  for (const category of categories) {
    for (const locale of Object.values(category.localized)) {
      Object.assign(locale, {
        contentStatus: "published", publicationApproved: true, routeImplemented: true, enabled: true
      });
    }
  }
  const get = await startSite(t, { "category-registry.json": registry });
  const sitemap = await (await get("/sitemap.xml")).text();
  for (const category of categories) {
    for (const { pathname } of Object.values(category.localized)) {
      const response = await get(pathname);
      assert.equal(response.status, 200);
      const html = await response.text();
      assert.ok(html.includes(`rel="canonical" href="${registry.siteUrl}${pathname}"`));
      assert.ok(sitemap.includes(`<loc>${registry.siteUrl}${pathname}</loc>`));
      for (const [language, alternate] of Object.entries(category.localized)) {
        assert.ok(html.includes(`rel="alternate" hreflang="${language}" href="${registry.siteUrl}${alternate.pathname}"`));
      }
      assert.doesNotMatch(html, /data-experience-card|\/dev\/experiences\/preview\//);
    }
  }
});
