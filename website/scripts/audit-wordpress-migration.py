"""Compare the public WordPress sitemap with public and editorial Astro builds."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import csv
from html.parser import HTMLParser
import json
from pathlib import Path
import subprocess
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree

SITE = "https://visit-hurghada.de"
DATA = Path(__file__).resolve().parents[1] / "src/data"


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.info = {}
        self.images = set()
        self.links = set()
        self.in_title = False
        self.feed(source)

    def handle_starttag(self, tag, raw):
        attrs = dict(raw)
        if tag == "title":
            self.in_title = True
        if tag == "a":
            href = attrs.get("href", "")
            if href.startswith("/") and not href.startswith("//"):
                self.links.add(urlsplit(href).path)
        if tag == "html":
            self.info["language"] = attrs.get("lang", "")
        if tag == "meta" and attrs.get("name") in {"robots", "description"}:
            self.info[attrs["name"]] = attrs.get("content", "")
        if tag == "img" and attrs.get("src"):
            self.images.add(attrs["src"])
        if tag == "script" and attrs.get("type") == "application/ld+json":
            self.info["structured data"] = "yes"
        if tag == "link" and attrs.get("rel") == "canonical":
            self.info["canonical"] = attrs.get("href", "")
        if tag == "link" and attrs.get("hreflang"):
            self.info["alternates"] = "yes"


    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False

    def handle_data(self, data):
        if self.in_title:
            self.info["title"] = self.info.get("title", "") + data


def load(path):
    return json.loads((DATA / path).read_text())


def probe(url):
    response = subprocess.run(
        ["curl", "-sS", "--max-time", "15", "-w", "\n%{http_code}", url],
        capture_output=True, text=True, errors="replace", check=False,
    )
    body, _, status = response.stdout.rpartition("\n")
    return status if status != "000" and status else "unavailable", Page(body)


def matrix(args):
    tree = ElementTree.parse(args.sitemap)
    live = sorted({value.text for value in tree.findall("{*}url/{*}loc")
                   if value.text and value.text.startswith(SITE + "/")})
    with ThreadPoolExecutor(max_workers=4) as workers:
        probes = dict(zip(live, workers.map(probe, live)))
    sources = set(live)
    rows = []

    def add(source, destination, language, area, preview="", action="", missing="", functionality="Editorial page"):
        if source:
            sources.discard(SITE + source)
        public = args.public / destination.lstrip("/") / "index.html" if destination else None
        protected = args.editorial / preview.lstrip("/") / "index.html" if preview else None
        selected = public if public and public.is_file() else protected if protected and protected.is_file() else None
        status = "Public build" if selected and selected == public else "Protected preview" if selected else "No built replacement"
        images, seo, links = "Unverified", "No built destination", "Unverified"
        if selected:
            page = Page(selected.read_text())
            root = args.public if selected == public else args.editorial
            missing_images = sum(image.startswith("/") and not (root / unquote(urlsplit(image).path).lstrip("/")).is_file()
                                 for image in page.images)
            images = f"{len(page.images)} image URLs; {missing_images} missing local files"
            seo = "; ".join(f"{key}={page.info.get(key, 'absent')}" for key in ("canonical", "alternates", "structured data", "robots"))
            seo += "; description present" if page.info.get("description") else "; description absent"
            seo += "; title present" if page.info.get("title", "").strip() else "; title absent"
            unresolved = []
            for link in page.links:
                target = root / unquote(link).lstrip("/")
                if not target.is_file() and not (target / "index.html").is_file():
                    unresolved.append(link)
            links = f"{len(page.links)} internal routes" + (": " + " ".join(sorted(unresolved)) if unresolved else "; all resolve")
        original, wordpress = probes.get(SITE + source, ("Not in live sitemap", Page("")))
        rows.append([SITE + source if source else "", destination, language, area, status, images,
                     functionality, seo, missing, action, original, wordpress.info.get("language", ""),
                     wordpress.info.get("canonical", ""), len(wordpress.images),
                     wordpress.info.get("structured data", "absent"), preview if protected and protected.is_file() else "", links])

    preview_slugs = load("experience-routes.json")
    for language in ("en", "de"):
        add("/", f"/{language}/", language, "Homepage", action="Review language entry and menu parity before cutover",
            functionality="Homepage, navigation and language switching")
        for key, category in load("category-registry.json")["categories"].items():
            item = category["localized"][language]
            legacy = {"activities": "/activities-2/", "tours": "/trip-types-2/", "transfers": "/transport-booking/"}.get(key, "")
            add(legacy, item["pathname"], language, key, f"/dev/content/{language}/category-{key}/",
                "Review suggested category mapping and redirect",
                "Verified hotel inventory and rates" if key == "hotels" else "",
                "Transfer fare preview; public submission gated" if key == "transfers" else "Category or editorial guide")
        for key, item in load("editorial/pages.json").items():
            localized = item["localized"][language]
            add(item["sourcePath"], f"/{language}/{localized['slug']}/", language, key,
                f"/dev/content/{language}/{key}/", "Review localized copy and explicit redirect approval")
        for item in load("legal/manifest.json")["documents"]:
            add("/terms-and-conditions/" if item["id"] == "terms" else "", item[language]["path"], language, item["id"],
                f"/dev/content/{language}/legal-{item['id']}/", "Verify publication gates after legal approval",
                "Legal approval and approved effective date")
        for item in load("seo-url-registry.json")["experiences"].values():
            localized = item["localized"][language]
            add(item.get("legacyPath") or "", localized["pathname"], language, item["section"],
                f"/dev/experiences/preview/{language}/{preview_slugs[item['experienceId']][language]}/", "Review both locales and confirm redirect only after approval",
                "Photography, departure-specific rates, inclusions and charter rules" if item["experienceId"] == "11911" else
                "Approved product imagery" if item["imageStatus"] == "missing" else "",
                "Experience checkout availability follows booking gates")
        add("/checkout-2/", f"/{language}/checkout/", language, "Checkout", action="Validate owner workflow in staging",
            functionality="Experience and transfer checkout; public submissions and payments gated")
    for source in sorted(sources):
        path = urlsplit(source).path
        product = path.startswith("/product/")
        add(path, "", "Source only", "Legacy WooCommerce product" if product else "Legacy page or utility",
            action="Match to approved catalog or classify for retirement" if product else "Review workflow before assigning a destination",
            missing="Verified product identity and disposition" if product else "Approved replacement or retirement decision",
            functionality="Parity unverified")
    columns = ["Original URL", "Replacement Astro URL", "Language", "Area", "Content migration status", "Image migration status",
               "Functional status", "SEO status", "Missing information", "Required corrective action", "WordPress HTTP",
               "WordPress language", "WordPress canonical", "WordPress image URL count", "WordPress structured data", "Private review route", "Astro internal links and unresolved targets"]
    with args.output.open("w", newline="") as stream:
        writer = csv.writer(stream, lineterminator="\n")
        writer.writerow(columns)
        writer.writerows(rows)
    print(f"{len(live)} live sitemap URLs, {len(rows)} matrix rows")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("sitemap", "public", "editorial", "output"):
        parser.add_argument(name, type=Path)
    matrix(parser.parse_args())
