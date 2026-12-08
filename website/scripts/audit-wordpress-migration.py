"""Compare the public WordPress sitemap with public and editorial Astro builds."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import csv
from html.parser import HTMLParser
import json
from pathlib import Path
import subprocess
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree

SITE = "https://visit-hurghada.de"
DATA = Path(__file__).resolve().parents[1] / "src/data"


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.info = {}
        self.images = set()
        self.links = set()
        self.anchors = set()
        self.alternates = {}
        self.json_ld = []
        self.in_title = False
        self.in_json_ld = False
        self.feed(source)

    def handle_starttag(self, tag, raw):
        attrs = dict(raw)
        if tag == "title":
            self.in_title = True
        if tag == "a":
            href = attrs.get("href", "")
            if href:
                self.anchors.add(href)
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
            self.in_json_ld = True
            self.json_ld.append("")
        if tag == "link" and attrs.get("rel") == "canonical":
            self.info["canonical"] = attrs.get("href", "")
        if tag == "link" and attrs.get("hreflang"):
            self.info["alternates"] = "yes"
            self.alternates[attrs["hreflang"]] = attrs.get("href", "")


    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        if tag == "script":
            self.in_json_ld = False

    def handle_data(self, data):
        if self.in_title:
            self.info["title"] = self.info.get("title", "") + data
        if self.in_json_ld:
            self.json_ld[-1] += data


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


def verify_cutover(build, matrix_file, decisions_file):
    def page_path(route):
        return build.joinpath(unquote(route).lstrip("/"), "index.html")

    def check_links(route, page):
        count = 0
        for href in page.anchors:
            destination = urlsplit(urljoin(SITE + route, href))
            if destination.scheme in {"http", "https"} and destination.netloc == urlsplit(SITE).netloc:
                link = build / unquote(destination.path).lstrip("/")
                assert link.is_file() or (link / "index.html").is_file(), (route, href)
                count += 1
        return count

    with matrix_file.open(newline="") as stream:
        rows = list(csv.DictReader(stream))
    with decisions_file.open(newline="") as stream:
        decisions = list(csv.DictReader(stream))
    public = {row["Replacement Astro URL"] for row in rows if row["Content migration status"] == "Public build"}
    protected = {row["Private review route"] for row in rows if row["Private review route"]}
    checkouts = {"/en/checkout/", "/de/checkout/"}
    pages = {route: Page(page_path(route).read_text()) for route in sorted(public)}
    sitemap = [loc.text for loc in ElementTree.parse(build / "sitemap.xml").findall("{*}url/{*}loc")]
    assert sorted(sitemap) == sorted(SITE + route for route in public - checkouts), "Public matrix and sitemap differ"
    assert all(not page_path(route).exists() for route in protected), "A protected review route exists in the public build"
    assert all(not page_path(urlsplit(row["Original URL"]).path).exists() for row in decisions), "An unresolved legacy URL exists in the build"

    internal_links = 0
    structured_pages = []
    for route, page in pages.items():
        assert page.info.get("title", "").strip() and page.info.get("description", "").strip(), route
        assert page.info.get("language") == route.split("/")[1], route
        if route in checkouts:
            assert "noindex" in page.info.get("robots", "").split(", "), route
            assert not page.info.get("canonical") and not page.alternates, route
        else:
            assert "noindex" not in page.info.get("robots", ""), route
            assert page.info.get("canonical") == SITE + route, route
            assert {"en", "de"} <= set(page.alternates) <= {"en", "de", "x-default"}, route
            assert page.alternates[page.info["language"]] == SITE + route, route
            if "x-default" in page.alternates:
                assert page.alternates["x-default"] == page.alternates["en"], route
            for language in ("en", "de"):
                alternate = page.alternates[language]
                assert alternate in sitemap, (route, alternate)
                target = pages[urlsplit(alternate).path]
                assert target.info["language"] == language and target.alternates == page.alternates, (route, alternate)
        if page.json_ld:
            for block in page.json_ld:
                json.loads(block)
            structured_pages.append(route)
        if route in {"/en/", "/de/"}:
            assert len(page.json_ld) == 1, route
            graph = json.loads(page.json_ld[0])["@graph"]
            assert {entity["@type"] for entity in graph} == {"Organization", "WebSite"}, route
            assert all(entity["url"] == SITE for entity in graph), route
            website = next(entity for entity in graph if entity["@type"] == "WebSite")
            assert set(website["inLanguage"]) == {"en", "de"}, route
        if route in checkouts:
            assert not page.json_ld, route
        internal_links += check_links(route, page)

    bridges = {"/" + path.parent.relative_to(build).as_posix() + "/": Page(path.read_text())
               for path in (build / "trip").glob("*/index.html")}
    bridges_without_canonical = sum(not page.info.get("canonical") for page in bridges.values())
    bridge_links = sum(check_links(route, page) for route, page in bridges.items())
    print(f"{len(pages)} public matrix pages, {len(sitemap)} sitemap URLs, {internal_links} same-site links, "
          f"{len(protected)} protected previews absent, {len(decisions)} unresolved legacy URLs absent")
    print(f"JSON-LD on {len(structured_pages)} public matrix pages; "
          f"{bridges_without_canonical} of {len(bridges)} legacy trip pages without a canonical, "
          f"{bridge_links} legacy trip same-site links")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify-cutover", action="store_true", help="Verify a local public build against existing migration evidence")
    parser.add_argument("paths", nargs="+", type=Path)
    args = parser.parse_args()
    if args.verify_cutover:
        if len(args.paths) != 3:
            parser.error("--verify-cutover takes PUBLIC_BUILD MATRIX_CSV DECISIONS_CSV")
        verify_cutover(*args.paths)
    else:
        if len(args.paths) != 4:
            parser.error("the migration audit takes SITEMAP PUBLIC_BUILD EDITORIAL_BUILD OUTPUT_CSV")
        matrix(argparse.Namespace(**dict(zip(("sitemap", "public", "editorial", "output"), args.paths))))
