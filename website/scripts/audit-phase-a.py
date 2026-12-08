"""Verify the isolated Phase A build and reconcile historical WordPress URLs offline."""
import argparse
import csv
import hashlib
import json
import re
from collections import defaultdict
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree

# Reuse the parser used in the full migration audit.
from importlib.util import module_from_spec, spec_from_file_location

root = Path(__file__).resolve().parents[1]
spec = spec_from_file_location("migration_audit", root / "scripts/audit-wordpress-migration.py")
audit = module_from_spec(spec)
spec.loader.exec_module(audit)
site = audit.SITE
engineering = root / "docs/engineering"
manifest = json.loads((root / "src/data/phase-a-routes.json").read_text())
pages = {page["path"]: (language, pair) for pair in manifest["pages"].values() for language, page in pair.items()}


def referenced_images(build):
    class ImageSources(HTMLParser):
        def handle_starttag(self, tag, raw):
            attrs = dict(raw)
            for name in ("src", "srcset", "href", "imagesrcset"):
                for candidate in (attrs.get(name) or "").split(","):
                    parts = candidate.split()
                    if parts and parts[0].startswith("/images/"):
                        references.add(parts[0].lstrip("/"))

    references = set()
    for html in build.rglob("*.html"):
        ImageSources().feed(html.read_text())
    return references


def trim_images():
    build = root / "dist-phase-a"
    references = referenced_images(build)
    assert references and all((build / path).is_file() for path in references)
    for asset in (build / "images").rglob("*"):
        if asset.is_file() and asset.relative_to(build).as_posix() not in references:
            asset.unlink()


def read_csv(name):
    with (engineering / name).open(newline="") as stream:
        return list(csv.DictReader(stream))


def verify(build):
    assert manifest["releaseAuthorized"] is False
    assert {"booking submission", "customer accounts", "payment collection", "redirect activation"} <= set(manifest["disabled"])
    expected_paths = pages | {"/": ("en", manifest["pages"]["home"])}
    rendered = {"/" if html.parent == build else "/" + html.parent.relative_to(build).as_posix() + "/": html
                for html in build.rglob("index.html")}
    assert set(rendered) == set(expected_paths), "Unexpected public page inventory"
    assert sorted(path.relative_to(build).as_posix() for path in build.rglob("*.html")) == sorted(
        path.relative_to(build).as_posix() for path in rendered.values()), "Unexpected standalone HTML"
    assert not any((build / entry).exists() for entry in ("api", "admin", "dev", "trip", "_redirects", "_headers", "redirects.json"))
    sitemap = [loc.text for loc in ElementTree.parse(build / "sitemap.xml").findall("{*}url/{*}loc")]
    assert sorted(sitemap) == sorted(site + route for route in pages), "Sitemap must list exactly the localized canonical pages"
    assert (build / "robots.txt").read_text() == "User-agent: *\nDisallow: /\n"
    assert referenced_images(build) == {path.relative_to(build).as_posix() for path in (build / "images").rglob("*") if path.is_file()}
    for route, (language, pair) in expected_paths.items():
        html = rendered[route].read_text()
        page = audit.Page(html)
        assert page.info.get("language") == language and page.info.get("title") and page.info.get("description"), route
        assert page.canonicals == [site + pair[language]["path"]], route
        expected_alternates = {lang: site + value["path"] for lang, value in pair.items()}
        if pair == manifest["pages"]["home"]:
            expected_alternates["x-default"] = expected_alternates["en"]
        assert page.alternates == expected_alternates and not page.duplicate_alternate, route
        assert not page.refresh and not page.robots and "<form" not in html.lower(), route
        for anchor in page.anchors:
            target = urlsplit(urljoin(site + route, anchor))
            if target.netloc == urlsplit(site).netloc:
                assert target.path in expected_paths, (route, anchor)
    print(f"Phase A verified {len(expected_paths)} pages, {len(sitemap)} sitemap URLs, reciprocal alternates and review-only robots")


def model_overlay(build, output):
    """Produce a local fixture payload. This function has no publishing or routing integration."""
    verify(build)
    assets = sorted(path.relative_to(build).as_posix() for directory in ("images", "_astro")
                    for path in (build / directory).rglob("*") if path.is_file())
    fingerprint = hashlib.sha256()
    for asset in assets:
        fingerprint.update(asset.encode() + b"\0" + hashlib.sha256((build / asset).read_bytes()).digest())
    namespace = f"/vh-phase-a/{fingerprint.hexdigest()[:16]}/"
    asset_routes = {"/" + path: namespace + path for path in assets}
    output.mkdir()
    for original, public_path in asset_routes.items():
        source = build / original.lstrip("/")
        if source.suffix == ".css":
            assert not re.search(r"url\s*\(", source.read_text(), re.IGNORECASE), "CSS URL requires explicit overlay mapping"
        target = output / public_path.lstrip("/")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(source.read_bytes())
    for route in sorted(pages):
        file = Path(route.lstrip("/")) / "index.html"
        html = (build / file).read_text()
        html = re.sub(r"/(?:images|_astro)/[^\s,\"'<>]+", lambda match: asset_routes[match[0]], html)
        target = output / file
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(html)
    expected = {p.lstrip("/") + "index.html" for p in pages} | {p.lstrip("/") for p in asset_routes.values()}
    assert {file.relative_to(output).as_posix() for file in output.rglob("*") if file.is_file()} == expected
    print(json.dumps({"authorized": False, "pages": sorted(pages), "assetNamespace": namespace,
                      "assets": sorted(asset_routes.values()), "retainedByWordPress": ["/", "/robots.txt", "/sitemap.xml"],
                      "fallback": "Preserve the complete original URI on every non-allowlisted request"}))


def report(output):
    observations = defaultdict(list)
    for row in read_csv("wordpress-migration-matrix.csv"):
        if row["WordPress HTTP"] == "200":
            observations[row["Original URL"]].append(row)
    trips = {row["Original WordPress URL"]: row for row in read_csv("legacy-trip-decisions.csv")}
    extra = {row["Original URL"]: row for row in read_csv("legacy-url-decisions.csv")}
    assert len(observations) == 62 and len(trips) == 15 and len(extra) == 35
    assert not set(trips) & set(extra) and set(trips) | set(extra) <= set(observations)
    with output.open("w", newline="") as stream:
        writer = csv.writer(stream, lineterminator="\n")
        writer.writerow(["Observed WordPress URL", "Phase A disposition", "EN candidate", "DE candidate", "Canonical and alternates", "Redirect", "Next approval"])
        for original, rows in sorted(observations.items()):
            replacements = {row["Language"]: row["Replacement Astro URL"] for row in rows if row["Replacement Astro URL"]}
            if original in extra:
                row = extra[original]
                status, en, de = "Unresolved", row["English candidate"], row["German candidate"]
                decision = row["Required decision"]
            elif original in trips:
                row = trips[original]
                status, en, de = "Protected product", row["English candidate"], row["German candidate"]
                decision = row["Redirect and publication decision"]
            else:
                en, de = (replacements.get(language, "") for language in ("en", "de"))
                status = "Phase A candidate" if en in pages and de in pages else "Retain WordPress; outside Phase A"
                decision = "Approve publication and equivalent route handling separately"
            seo = "Self-canonical localized pages and reciprocal EN/DE alternates" if en in pages and de in pages and status == "Phase A candidate" else "Preserve existing WordPress signals until each replacement is approved"
            writer.writerow([original, status, en, de, seo, "Inactive; retain WordPress except for expressly approved paths", decision])
    print(f"Wrote {len(observations)} observed source URL dispositions")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build", type=Path)
    parser.add_argument("--report", type=Path)
    parser.add_argument("--trim-images", action="store_true", help="Remove unrelated copied images from the generated Phase A build")
    parser.add_argument("--model-overlay", type=Path, help="Build a private routing fixture with an exact page and namespaced asset allowlist")
    args = parser.parse_args()
    if args.trim_images:
        trim_images()
    if args.build:
        verify(args.build)
    if args.report:
        report(args.report)
    if args.model_overlay:
        if not args.build:
            parser.error("--model-overlay requires --build")
        model_overlay(args.build, args.model_overlay)
