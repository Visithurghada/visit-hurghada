"""Package an audited preview without an unauthenticated static directory."""
import argparse
import json
import re
import subprocess
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
PHASE_A = ROOT / "dist-phase-a"
TYPES = {".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".webp": "image/webp", ".svg": "image/svg+xml",
         ".ico": "image/x-icon", ".jpg": "image/jpeg", ".png": "image/png", ".avif": "image/avif",
         ".woff2": "font/woff2"}
SAFE_NAME = re.compile(r"[a-zA-Z0-9_.\-/]+")


def package(output, revision):
    subprocess.run(["python3", str(ROOT / "scripts/audit-phase-a.py"), "--build", str(PHASE_A)], check=True)
    source = json.loads((ROOT / "src/data/phase-a-routes.json").read_text())
    paths = ["/"] + [entry["path"] for group in source["pages"].values() for entry in group.values()]
    pages = {path: {"name": path.lstrip("/") + "index.html", "type": "text/html; charset=utf-8"} for path in paths}
    assets = {}
    for file in sorted(PHASE_A.rglob("*")):
        name = file.relative_to(PHASE_A).as_posix()
        if file.is_symlink():
            raise ValueError(f"Unexpected symlink in build: {name}")
        if not file.is_file():
            continue
        if not name.startswith(("_astro/", "images/")) and name not in {"favicon.svg", "favicon.ico"}:
            continue
        if not SAFE_NAME.fullmatch(name) or file.suffix not in TYPES:
            raise ValueError(f"Unexpected asset location: {name}")
        assets["/" + name] = {"name": name, "type": TYPES[file.suffix]}
    assets["/robots.txt"] = {"name": "robots.txt", "type": "text/plain; charset=utf-8"}

    with ZipFile(output, "x", ZIP_DEFLATED) as bundle:
        for name in ("package.json", "package-lock.json", "server.cjs"):
            bundle.write(ROOT / "hosting/hostinger" / name, name)
        bundle.writestr("preview-manifest.json", json.dumps({"revision": revision, "pages": pages, "assets": assets}, indent=2) + "\n")
        for record in [*pages.values(), *assets.values()]:
            name = record["name"]
            bundle.write(PHASE_A / name, "preview-content/" + name)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("output", type=Path)
    cli.add_argument("--revision", required=True, help="Full Git commit used to build the audited content")
    args = cli.parse_args()
    if not re.fullmatch(r"[a-f0-9]{40}", args.revision):
        cli.error("--revision must be a full Git commit")
    package(args.output, args.revision)
