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
        self.duplicate_alternate = False
        self.json_ld = []
        self.robots = []
        self.canonicals = []
        self.refresh = False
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
        if tag == "meta" and (attrs.get("name") or "").lower() in {"robots", "googlebot", "bingbot"}:
            self.robots.append((attrs["name"].lower(), attrs.get("content", "")))
        if tag == "meta" and (attrs.get("http-equiv") or "").lower() == "refresh":
            self.refresh = True
        if tag == "img" and attrs.get("src"):
            self.images.add(attrs["src"])
        if tag == "script" and attrs.get("type") == "application/ld+json":
            self.info["structured data"] = "yes"
            self.in_json_ld = True
            self.json_ld.append("")
        if tag == "link" and attrs.get("rel") == "canonical":
            self.info["canonical"] = attrs.get("href", "")
            self.canonicals.append(attrs.get("href", ""))
        if tag == "link" and attrs.get("hreflang"):
            self.info["alternates"] = "yes"
            self.duplicate_alternate |= attrs["hreflang"] in self.alternates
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


def legacy_trip_evidence(rows):
    seo = load("seo-url-registry.json")
    metadata = load("experiences/metadata.json")["experiences"]
    checkout = load("booking-config.json")
    source = {str(tour["id"]): tour for tour in load("tours.json")}
    registry = {id: entry for id, entry in seo["experiences"].items() if entry["legacyPath"]}
    assert not seo["migrationActive"], "Experience migration gate activated without cutover approval"
    assert set(registry) == set(source), "Legacy trip registry differs from the WordPress export"
    assert len({entry["legacyPath"] for entry in registry.values()}) == len(registry), "Duplicate legacy trip routes"
    for id, entry in registry.items():
        tour = source[id]
        assert entry["experienceId"] == id and tour["originalUrl"] == SITE + entry["legacyPath"], id
        assert not entry["publicationApproved"] and not entry["redirectActive"] and not metadata[id]["publicationApproved"], id
        drafts = {}
        for language in ("en", "de"):
            localized = entry["localized"][language]
            expected = [row for row in rows if row["Original URL"] == tour["originalUrl"] and row["Language"] == language]
            assert len(expected) == 1, (id, language)
            row = expected[0]
            assert row["WordPress HTTP"] == "200" and row["Content migration status"] == "Protected preview" and row["Private review route"], (id, language)
            assert row["Replacement Astro URL"] == localized["pathname"] and localized["absoluteUrl"] == SITE + localized["pathname"], (id, language)
            draft = load(f"experiences/{language}/{id}.json")
            assert str(draft["experienceId"]) == id and draft["language"] == language, (id, language)
            drafts[language] = draft
        image = metadata[id]["image"]
        if image:
            assert (DATA.parents[1] / "public" / image.lstrip("/")).is_file(), (id, image)
        yield tour, entry, drafts, image, checkout.get(id, {})


def write_legacy_trip_register(matrix_file, output):
    with matrix_file.open(newline="") as stream:
        rows = list(csv.DictReader(stream))
    pricing = load("pricing.json")
    with output.open("w", newline="") as stream:
        writer = csv.writer(stream, lineterminator="\n")
        writer.writerow(["Original WordPress URL", "Product ID", "Source title and intent", "English candidate", "German candidate",
                         "Draft content", "Image and rights", "Pricing and inclusions", "Booking and availability",
                         "Canonical and alternates", "Redirect and publication decision"])
        for tour, entry, drafts, image, booking in legacy_trip_evidence(rows):
            id = entry["experienceId"]
            decision = {
                "11911": "Owner approved Sea Pirates Egypt M.Y. TOPAZ as the replacement on 2026-12-08. Verify departure rates, inclusions, photography and charter allocation; obtain separate release approval.",
                "11714": "Owner approved Orange Bay as the replacement on 2026-12-08. Confirm publication and redirect authorization separately.",
            }.get(id, "Approve localized copy, image rights, commercial details and route equivalence before publication.")
            writer.writerow([tour["originalUrl"], id, tour["title"], entry["localized"]["en"]["pathname"], entry["localized"]["de"]["pathname"],
                             f"EN {drafts['en']['status']}; DE {drafts['de']['status']}; editorial and commercial review pending",
                             (f"{image}; rights approval pending" if image else "Missing approved image"),
                             f"{'Indicative tariff data present' if id in pricing or booking else 'No tariff config'}; draft inclusions EN {len(drafts['en']['included'])}/DE {len(drafts['de']['included'])}; confirm current terms",
                             f"{'Booking enabled' if booking.get('bookingEnabled') else 'Booking disabled'}; {'schedule config present' if booking.get('availability') else 'no schedule config'}; verify supplier inventory",
                             "Keep legacy metadata unchanged. After owner approval, self-canonicalize each published locale and add reciprocal EN/DE alternates.",
                             "Retain existing legacy page. No redirect or localized publication. " + decision])


def write_redirect_proposal(matrix_file, output):
    with matrix_file.open(newline="") as stream:
        evidence = list(legacy_trip_evidence(list(csv.DictReader(stream))))
    sources = {entry["legacyPath"] for _, entry, _, _, _ in evidence}
    destinations = set()
    rules = []
    for _, entry, _, _, _ in evidence:
        localized = {language: value["pathname"] for language, value in entry["localized"].items()}
        for language, target in localized.items():
            assert target.startswith(f"/{language}/") and target != f"/{language}/", target
            assert target not in sources | destinations, target
            destinations.add(target)
        rules.append({"source": entry["legacyPath"], "productId": entry["experienceId"], "status": 301,
                      "futureDestination": localized["en"], "localeCandidates": localized,
                      "identityApproval": entry.get("ownerReplacementApproval"),
                      "destinationStatus": "protected editorial preview only", "active": False})
    output.write_text(json.dumps({"active": False, "rules": rules}, ensure_ascii=False, indent=2) + "\n")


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
    trip_evidence = list(legacy_trip_evidence(rows))
    legacy = {entry["legacyPath"] for _, entry, _, _, _ in trip_evidence}
    candidates = {localized[key] for _, entry, _, _, _ in trip_evidence for localized in entry["localized"].values()
                  for key in ("pathname", "previousPath")}
    observed = {row["Original URL"] for row in rows if row["WordPress HTTP"] == "200"}
    assert len(observed) == 62, "Observed WordPress sitemap inventory changed"
    source_only = {row["Original URL"] for row in rows if row["Language"] == "Source only"}
    assert len(decisions) == len(source_only) == 35 and {row["Original URL"] for row in decisions} == source_only, "Legacy disposition register differs from the 35 source-only matrix URLs"
    for row in decisions:
        assert row["Redirect proposal"].startswith("Inactive;") and row["Publication gate"], row["Original URL"]
    public = {row["Replacement Astro URL"] for row in rows if row["Content migration status"] == "Public build"}
    protected = {row["Private review route"] for row in rows if row["Private review route"]}
    checkouts = {"/en/checkout/", "/de/checkout/"}
    pages = {route: Page(page_path(route).read_text()) for route in sorted(public)}
    sitemap = [loc.text for loc in ElementTree.parse(build / "sitemap.xml").findall("{*}url/{*}loc")]
    assert sorted(sitemap) == sorted(SITE + route for route in public - checkouts), "Public matrix and sitemap differ"
    assert all(not page_path(route).exists() for route in protected), "A protected review route exists in the public build"
    assert all(not page_path(route).exists() for route in candidates), "An unapproved localized trip route exists in the public build"
    assert all(not page_path(urlsplit(row["Original URL"]).path).exists() for row in decisions), "An unresolved legacy URL exists in the build"
    assert all(not (build / path).exists() for path in ("dev", "admin", "_redirects", "_headers", "redirects.json")), "Unexpected private content or edge rules in the public build"
    assert {path.relative_to(build).as_posix() for path in build.rglob("*.html")} == {
        page_path(route).relative_to(build).as_posix() for route in public | legacy | {"/"}
    }, "Unexpected public page inventory"

    internal_links = 0
    structured_pages = []
    for route, page in pages.items():
        assert not page.refresh and not page.duplicate_alternate, route
        assert page.info.get("title", "").strip() and page.info.get("description", "").strip(), route
        assert page.info.get("language") == route.split("/")[1], route
        if route in checkouts:
            assert page.robots == [("robots", "noindex, nofollow")], route
            assert not page.canonicals and not page.alternates, route
        else:
            assert not page.robots, route
            assert page.canonicals == [SITE + route], route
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
    assert set(bridges) == legacy, "Emitted legacy trip routes differ from the WordPress export"
    for route, page in bridges.items():
        assert not (page.canonicals or page.alternates or page.robots or page.refresh), f"Unapproved legacy SEO relationship at {route}"
    bridge_links = sum(check_links(route, page) for route, page in bridges.items())
    print(f"{len(pages)} public matrix pages, {len(sitemap)} sitemap URLs, {internal_links} same-site links, "
          f"{len(protected)} protected previews absent, {len(decisions)} unresolved legacy URLs absent")
    print(f"JSON-LD on {len(structured_pages)} public matrix pages; "
          f"{len(bridges)} legacy trip pages with no new canonical, alternate, indexing or redirect rules, "
          f"{bridge_links} legacy trip same-site links")


def verify_editorial(build, matrix_file):
    with matrix_file.open(newline="") as stream:
        rows = list(csv.DictReader(stream))
    protected = {row["Private review route"]: row["Language"] for row in rows if row["Private review route"]}
    for route, language in protected.items():
        page = Page((build / route.lstrip("/") / "index.html").read_text())
        assert page.info.get("language") == language, route
        assert page.robots == [("robots", "noindex, nofollow")], route
        assert not (page.canonicals or page.alternates or page.refresh), route
    print(f"{len(protected)} localized editorial previews have private indexing and URL metadata")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--verify-cutover", action="store_true", help="Verify a local public build against existing migration evidence")
    modes.add_argument("--verify-editorial", action="store_true", help="Verify localized protection of all recorded previews")
    modes.add_argument("--legacy-trip-register", action="store_true", help="Write the protected legacy trip decision register from committed evidence")
    modes.add_argument("--redirect-proposal", action="store_true", help="Write inactive redirect proposals from verified WordPress identities")
    parser.add_argument("paths", nargs="+", type=Path)
    args = parser.parse_args()
    if args.redirect_proposal:
        if len(args.paths) != 2:
            parser.error("--redirect-proposal takes MATRIX_CSV OUTPUT_JSON")
        write_redirect_proposal(*args.paths)
    elif args.legacy_trip_register:
        if len(args.paths) != 2:
            parser.error("--legacy-trip-register takes MATRIX_CSV OUTPUT_CSV")
        write_legacy_trip_register(*args.paths)
    elif args.verify_editorial:
        if len(args.paths) != 2:
            parser.error("--verify-editorial takes EDITORIAL_BUILD MATRIX_CSV")
        verify_editorial(*args.paths)
    elif args.verify_cutover:
        if len(args.paths) != 3:
            parser.error("--verify-cutover takes PUBLIC_BUILD MATRIX_CSV DECISIONS_CSV")
        verify_cutover(*args.paths)
    else:
        if len(args.paths) != 4:
            parser.error("the migration audit takes SITEMAP PUBLIC_BUILD EDITORIAL_BUILD OUTPUT_CSV")
        matrix(argparse.Namespace(**dict(zip(("sitemap", "public", "editorial", "output"), args.paths))))
